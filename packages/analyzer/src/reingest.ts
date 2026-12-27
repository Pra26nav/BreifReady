import { z } from 'zod';
import { runVagueLexiconPass } from './lexicon.js';
import { ROLE_PRESETS } from './presets.js';
import {
  buildPrioritizedQuestions,
  evaluateMissingDecisions,
} from './extractionService.js';
import {
  MISSING_DECISION_KEYS,
  ReviewPayloadSchema,
  type MissingDecisionKey,
  type ReviewPayload,
} from './reviewSchemas.js';
import {
  TO_BE_CONFIRMED,
  type ExtractedItem,
  type RolePreset,
  type VagueFlag,
} from './schemas.js';
import { verifyGrounding, verifyQuoteSubstring } from './verify.js';

export const AuditSourceSchema = z.enum([
  'initial_extract',
  'client_reply',
  'preset_change',
]);
export type AuditSource = z.infer<typeof AuditSourceSchema>;

export const AuditEntrySchema = z.object({
  id: z.string().min(1),
  timestamp: z.string().datetime(),
  source: AuditSourceSchema,
  label: z.string().min(1),
  summary: z.string().min(1),
  flippedToConfirmedCount: z.number().int().nonnegative(),
  newVagueFlagsCount: z.number().int().nonnegative(),
  remainingMissingCount: z.number().int().nonnegative(),
  preservedManualEditsCount: z.number().int().nonnegative(),
  details: z.array(z.string()),
});
export type AuditEntry = z.infer<typeof AuditEntrySchema>;

export const ReingestRequestSchema = z.object({
  currentPayload: ReviewPayloadSchema,
  currentSourceText: z.string().min(1),
  replyText: z.string().min(1, 'Client reply cannot be empty.').max(50_000),
  replyNumber: z.number().int().positive().default(1),
  preset: z.enum(['web_app', 'landing_page', 'design_sprint']).optional(),
});
export type ReingestRequest = z.infer<typeof ReingestRequestSchema>;

export interface ReingestResult {
  combinedSourceText: string;
  payload: ReviewPayload;
  resolvedItems: ExtractedItem[];
  resolvedDecisionKeys: MissingDecisionKey[];
  newVagueFlags: VagueFlag[];
  auditEntry: AuditEntry;
}

interface ReplySpan {
  quote: string;
  startOffset: number;
  endOffset: number;
}

/**
 * Splits `replyText` into trimmed sentence/line spans with exact UTF-16 offsets
 * shifted by `baseOffset` into `combinedSourceText`.
 */
function segmentReplySpans(
  combinedSourceText: string,
  baseOffset: number,
  replyText: string,
): ReplySpan[] {
  const spans: ReplySpan[] = [];
  const regex = /[^.!?\r\n]+[.!?]?/g;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(replyText)) !== null) {
    const seg = match[0];
    if (seg.length === 0) {
      regex.lastIndex += 1;
      continue;
    }
    const leadingWs = seg.length - seg.trimStart().length;
    const trimmed = seg.trim();
    if (trimmed.length < 4) continue;

    const startOffset = baseOffset + match.index + leadingWs;
    const endOffset = startOffset + trimmed.length;
    const check = verifyQuoteSubstring(
      combinedSourceText,
      trimmed,
      startOffset,
      endOffset,
    );
    if (check.ok) {
      spans.push({ quote: trimmed, startOffset, endOffset });
    }
  }
  return spans;
}

/**
 * Deterministic topic patterns used to match a client reply sentence to a
 * previously Missing or Unclear item so we can flip it to Confirmed.
 */
const DECISION_EVIDENCE_PATTERNS: Record<MissingDecisionKey, RegExp[]> = {
  deadline: [
    /\b(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+\d{1,2}(?:,\s*\d{4})?\b/i,
    /\b\d{4}-\d{2}-\d{2}\b/,
    /\b(?:within|in)\s+\d+\s+(?:business\s+)?(?:days?|weeks?|months?)\b/i,
    /\b(?:end of (?:the )?(?:week|month|quarter)|q[1-4](?:\s+\d{4})?)\b/i,
    /\b(?:deadline|launch|due|ship)\b[^.!?\r\n]{0,40}\b(?:monday|tuesday|wednesday|thursday|friday|\d{1,2}\/\d{1,2})/i,
  ],
  pages: [
    /\b(pages?|screens?|views?|hero|pricing|faq|homepage|landing page|dashboard|admin panel|portal|settings|onboarding|checkout|about|contact)\b/i,
  ],
  features: [
    /\b(login|auth(?:entication)?|sign[\s-]?in|sign[\s-]?up|sso|oauth|roles?|permissions?|export|csv|search|filter|waitlist|lead form|form|notifications?|payments?|billing|analytics|tracking|cms|api|webhook|integration)\b/i,
  ],
  content_owner: [
    /\b(content[\s_-]?owner|owner:?|copy(?:writing)?|headlines?|brand assets?|assets?|images?|logo)\b/i,
    /\b(we will|we'll|i'll|i will|our team|maya|alex|sarah|john|[A-Z][a-z]+\s+[A-Z][a-z]+)\b[^.!?\r\n]{0,50}\b(owns?|provide|send|supply|deliver|copy|content|assets?)\b/i,
  ],
  definition_of_done: [
    /\b(definition of done|acceptance criteria|sign[\s-]?off|qa|unit tests?|tests? pass(?:ing)?|wcag|lighthouse|browser support|staging deploy|handoff|documentation|docs|readout|approved)\b/i,
  ],
};

function findMatchingSpan(
  spans: readonly ReplySpan[],
  patterns: readonly RegExp[],
  vagueFlags: readonly VagueFlag[],
): { span: ReplySpan; hasVague: boolean } | null {
  for (const span of spans) {
    if (patterns.some((p) => p.test(span.quote))) {
      const hasVague = vagueFlags.some(
        (f) => f.startOffset >= span.startOffset && f.endOffset <= span.endOffset,
      );
      return { span, hasVague };
    }
  }
  return null;
}

/**
 * Deterministic client-reply re-ingestion pass.
 *
 * Appends the reply into an immutable transcript block (`combinedSourceText`) so
 * every prior character offset stays 100% valid, flips resolved `Unclear` and
 * `Missing` items to `Confirmed` with updated verbatim quotes and offsets,
 * preserves any existing confirmed items untouched, re-evaluates missing decisions
 * and prioritized questions using the active RolePreset, and returns a structured
 * `AuditEntry` (manual UI edits are preserved separately by the caller).
 */
export function mergeClientReply(args: {
  currentPayload: ReviewPayload;
  currentSourceText: string;
  replyText: string;
  replyNumber: number;
  preset?: RolePreset;
}): ReingestResult {
  const { currentPayload, currentSourceText, replyText, replyNumber } = args;
  const preset: RolePreset = args.preset ?? currentPayload.preset;
  const presetConfig = ROLE_PRESETS[preset];

  const header = `\n\n--- Client Reply #${replyNumber} ---\n`;
  const baseOffset = currentSourceText.length + header.length;
  const combinedSourceText = `${currentSourceText}${header}${replyText}`;

  // Scan the entire reply for vague lexicon words at exact combined offsets.
  const allVagueFlags = runVagueLexiconPass(combinedSourceText);
  const newVagueFlags = allVagueFlags.filter((f) => f.startOffset >= baseOffset);
  const replySpans = segmentReplySpans(combinedSourceText, baseOffset, replyText);

  const confirmedItems: ExtractedItem[] = [...currentPayload.confirmedItems];
  const unclearItems: ExtractedItem[] = [];
  const missingItems: ExtractedItem[] = [];
  const resolvedItems: ExtractedItem[] = [];
  const resolvedDecisionKeys: MissingDecisionKey[] = [];
  const auditDetails: string[] = [];

  const replyLabel = `Client Reply #${replyNumber}`;

  // 1. Try resolving previously Unclear items with concrete non-vague reply evidence.
  for (const item of currentPayload.unclearItems) {
    let patterns: RegExp[] = [];
    if (item.category === 'date') patterns = DECISION_EVIDENCE_PATTERNS.deadline;
    else if (item.category === 'feature') patterns = DECISION_EVIDENCE_PATTERNS.features;
    else if (item.category === 'responsibility')
      patterns = DECISION_EVIDENCE_PATTERNS.content_owner;
    else if (item.category === 'constraint')
      patterns = DECISION_EVIDENCE_PATTERNS.definition_of_done;
    else patterns = DECISION_EVIDENCE_PATTERNS.pages;

    const match = findMatchingSpan(replySpans, patterns, newVagueFlags);
    if (match && !match.hasVague) {
      const updated: ExtractedItem = {
        ...item,
        status: 'Confirmed',
        quote: match.span.quote,
        startOffset: match.span.startOffset,
        endOffset: match.span.endOffset,
        rationale: `Resolved to Confirmed via ${replyLabel} with concrete wording.`,
      };
      confirmedItems.push(updated);
      resolvedItems.push(updated);
      auditDetails.push(
        `Flipped Unclear → Confirmed: "${item.label}" ("${match.span.quote}").`,
      );
    } else {
      unclearItems.push(item);
    }
  }

  // 2. Try resolving previously Missing items (canonical decisions + preset deliverables/slots).
  for (const item of currentPayload.missingItems) {
    let match: { span: ReplySpan; hasVague: boolean } | null = null;
    let decisionKey: MissingDecisionKey | null = null;

    if (item.id.startsWith('missing-decision-')) {
      const key = item.id.replace(
        'missing-decision-',
        '',
      ) as MissingDecisionKey;
      if (MISSING_DECISION_KEYS.includes(key)) {
        decisionKey = key;
        match = findMatchingSpan(
          replySpans,
          DECISION_EVIDENCE_PATTERNS[key],
          newVagueFlags,
        );
      }
    } else {
      const expected = presetConfig.expectedDeliverables.find(
        (d) => d.label === item.label,
      );
      if (expected) {
        match = findMatchingSpan(replySpans, expected.patterns, newVagueFlags);
      } else if (item.category === 'date') {
        match = findMatchingSpan(
          replySpans,
          DECISION_EVIDENCE_PATTERNS.deadline,
          newVagueFlags,
        );
      } else if (item.category === 'responsibility') {
        match = findMatchingSpan(
          replySpans,
          DECISION_EVIDENCE_PATTERNS.content_owner,
          newVagueFlags,
        );
      } else if (item.category === 'constraint') {
        match = findMatchingSpan(
          replySpans,
          DECISION_EVIDENCE_PATTERNS.definition_of_done,
          newVagueFlags,
        );
      }
    }

    if (match) {
      const nextStatus = match.hasVague ? 'Unclear' : 'Confirmed';
      const updated: ExtractedItem = {
        ...item,
        status: nextStatus,
        quote: match.span.quote,
        startOffset: match.span.startOffset,
        endOffset: match.span.endOffset,
        rationale: match.hasVague
          ? `Addressed in ${replyLabel}, but kept Unclear because it includes vague terminology.`
          : `Resolved from Missing → Confirmed via ${replyLabel}.`,
      };
      if (nextStatus === 'Confirmed') {
        confirmedItems.push(updated);
        resolvedItems.push(updated);
        if (decisionKey) resolvedDecisionKeys.push(decisionKey);
        auditDetails.push(
          `Flipped Missing → Confirmed: "${item.label}" ("${match.span.quote}").`,
        );
      } else {
        unclearItems.push(updated);
        auditDetails.push(
          `Updated Missing → Unclear: "${item.label}" (contains vague term in ${replyLabel}).`,
        );
      }
    } else {
      missingItems.push(item);
    }
  }

  // Re-check canonical decisions against combined verified items and combined text.
  const verifiedGrounded = [...confirmedItems, ...unclearItems];
  const { missingDecisions } = evaluateMissingDecisions(
    combinedSourceText,
    verifiedGrounded,
  );
  // Keep any decision key still unresolved if it wasn't explicitly resolved cleanly.
  const remainingMissingDecisions = missingDecisions.filter(
    (key) => !resolvedDecisionKeys.includes(key),
  );

  // Sync updated BriefDraft deliverables without discarding grounded items.
  const updatedDeliverables = presetConfig.expectedDeliverables.map(
    (expected) => {
      const matched = verifiedGrounded.filter((item) =>
        expected.patterns.some((pattern) => pattern.test(item.quote)),
      );
      if (matched.length === 0) {
        return {
          id: expected.id,
          label: expected.label,
          value: TO_BE_CONFIRMED,
          status: 'Missing' as const,
          required: expected.required,
          sourceItemIds: missingItems
            .filter((m) => m.label === expected.label)
            .map((m) => m.id),
        };
      }
      const anyUnclear = matched.some((m) => m.status === 'Unclear');
      return {
        id: expected.id,
        label: expected.label,
        value: matched[0]!.quote,
        status: anyUnclear ? ('Unclear' as const) : ('Confirmed' as const),
        required: expected.required,
        sourceItemIds: matched.map((m) => m.id),
      };
    },
  );

  const unresolvedFields = [
    ...(currentPayload.briefDraft.projectTitle === TO_BE_CONFIRMED
      ? [
          {
            field: 'projectTitle',
            value: TO_BE_CONFIRMED,
            reason: 'No explicit title found in request or client replies.',
          },
        ]
      : []),
    ...(currentPayload.briefDraft.summary === TO_BE_CONFIRMED
      ? [
          {
            field: 'summary',
            value: TO_BE_CONFIRMED,
            reason: 'No grounded summary found in request or client replies.',
          },
        ]
      : []),
    ...remainingMissingDecisions.map((key) => ({
      field: key,
      value: TO_BE_CONFIRMED,
      reason: `Canonical decision "${key}" is still unresolved after ${replyLabel}.`,
    })),
  ];

  const prioritizedQuestions = buildPrioritizedQuestions({
    missingDecisions: remainingMissingDecisions,
    vagueFlags: allVagueFlags,
    unclearItems,
    presetMissingItems: missingItems,
    unresolvedFields,
    preset,
  });

  const verification = verifyGrounding(combinedSourceText, allVagueFlags, [
    ...confirmedItems,
    ...unclearItems,
    ...missingItems,
  ]);

  const updatedPayload = ReviewPayloadSchema.parse({
    ...currentPayload,
    preset,
    analyzedAt: new Date().toISOString(),
    rawRequestLength: combinedSourceText.length,
    confirmedItems,
    unclearItems,
    missingItems,
    missingDecisions: remainingMissingDecisions,
    vagueFlags: allVagueFlags,
    prioritizedQuestions,
    briefDraft: {
      ...currentPayload.briefDraft,
      deliverablesChecklist: updatedDeliverables,
      clientQuestions: prioritizedQuestions.map((q) => q.question),
      unresolvedFields,
    },
    verification,
  });

  if (newVagueFlags.length > 0) {
    auditDetails.push(
      `Flagged ${newVagueFlags.length} vague term(s) inside ${replyLabel}: ${Array.from(
        new Set(newVagueFlags.map((f) => f.term)),
      ).join(', ')}.`,
    );
  }
  if (auditDetails.length === 0) {
    auditDetails.push(
      `Ingested ${replyLabel}, but no previously Missing or Unclear items matched unambiguous evidence.`,
    );
  }

  const auditEntry: AuditEntry = AuditEntrySchema.parse({
    id: `audit-reply-${replyNumber}-${Date.now()}`,
    timestamp: new Date().toISOString(),
    source: 'client_reply',
    label: replyLabel,
    summary:
      resolvedItems.length > 0
        ? `Flipped ${resolvedItems.length} item${resolvedItems.length === 1 ? '' : 's'} to Confirmed from ${replyLabel}.`
        : `Reviewed ${replyLabel}; ${missingItems.length} item${missingItems.length === 1 ? '' : 's'} still Missing.`,
    flippedToConfirmedCount: resolvedItems.length,
    newVagueFlagsCount: newVagueFlags.length,
    remainingMissingCount: missingItems.length,
    preservedManualEditsCount: 0,
    details: auditDetails,
  });

  return {
    combinedSourceText,
    payload: updatedPayload,
    resolvedItems,
    resolvedDecisionKeys,
    newVagueFlags,
    auditEntry,
  };
}
