import { getLexiconEntry, runVagueLexiconPass } from './lexicon.js';
import { ROLE_PRESETS } from './presets.js';
import { sanitizePromptInput } from './sanitizer.js';
import {
  AnalysisResultSchema,
  TO_BE_CONFIRMED,
  type AnalysisResult,
  type BriefDeliverableItem,
  type BriefDraft,
  type BriefScopeItem,
  type ExtractedItem,
  type ItemCategory,
  type ItemStatus,
  type RolePreset,
  type UnresolvedField,
  type VagueFlag,
} from './schemas.js';
import { verifyGrounding, verifyQuoteSubstring } from './verify.js';

export const ENGINE_VERSION = '0.1.0-deterministic';

interface SentenceSpan {
  quote: string;
  startOffset: number;
  endOffset: number;
}

/**
 * Splits rawText into trimmed non-empty line/sentence spans while preserving
 * exact UTF-16 character offsets into the unmodified `rawText`.
 */
function segmentSentences(rawText: string): SentenceSpan[] {
  const spans: SentenceSpan[] = [];
  const regex = /[^.!?\r\n]+[.!?]?/g;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(rawText)) !== null) {
    const rawSegment = match[0];
    if (rawSegment.length === 0) {
      regex.lastIndex += 1;
      continue;
    }

    const leadingWs = rawSegment.length - rawSegment.trimStart().length;
    const trimmed = rawSegment.trim();
    if (trimmed.length === 0) {
      continue;
    }

    const startOffset = match.index + leadingWs;
    const endOffset = startOffset + trimmed.length;
    spans.push({
      quote: rawText.slice(startOffset, endOffset),
      startOffset,
      endOffset,
    });
  }

  return spans;
}

function spanContainsVagueFlag(
  span: SentenceSpan,
  vagueFlags: readonly VagueFlag[],
): VagueFlag[] {
  return vagueFlags.filter(
    (flag) =>
      flag.startOffset >= span.startOffset && flag.endOffset <= span.endOffset,
  );
}

interface ExtractionRule {
  category: ItemCategory;
  label: string;
  pattern: RegExp;
  rationaleConfirmed: string;
  forceUnclear?: boolean;
  rationaleUnclear?: string;
}

const EXTRACTION_RULES: ExtractionRule[] = [
  // Dates & timelines
  {
    category: 'date',
    label: 'Concrete deadline / milestone date',
    pattern:
      /\b(by|before|on|deadline[:\s]+|launch(?:ing)?\s+(?:on|by|in)?)\s*((?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+\d{1,2}(?:,\s*\d{4})?|\d{4}-\d{2}-\d{2}|\d{1,2}\/\d{1,2}(?:\/\d{2,4})?|\d+\s+(?:days?|weeks?|months?)|monday|tuesday|wednesday|thursday|friday|next week|end of month|q[1-4])\b/i,
    rationaleConfirmed:
      'Contains an explicit calendar date, weekday, or bounded duration.',
  },
  {
    category: 'date',
    label: 'Unbounded urgency marker',
    pattern: /\b(asap|as soon as possible|soon|quickly|rush)\b/i,
    forceUnclear: true,
    rationaleConfirmed: '',
    rationaleUnclear:
      'Expresses urgency without an exact calendar date or agreed milestone.',
  },

  // Constraints (budget, tech, platform, negative constraints)
  {
    category: 'constraint',
    label: 'Budget constraint',
    pattern:
      /\b(?:budget|fee|cap|price|around|up to|fixed)\b[^.!?\r\n]{0,30}(?:\$|usd|eur|gbp|₹)\s?\d[\d,]*(?:\.\d{1,2})?|\$\s?\d[\d,]*(?:\.\d{1,2})?\b/i,
    rationaleConfirmed: 'Explicit budget figure grounded in client input.',
  },
  {
    category: 'constraint',
    label: 'Technical stack / platform constraint',
    pattern:
      /\b(react|next\.?js|vue|angular|svelte|typescript|node|express|fastapi|python|tailwind|figma|webflow|shopify|wordpress|postgres|supabase|firebase|aws|vercel|wcag|gdpr|hipaa|desktop and tablet|mobile|tablet|desktop|responsive)\b/i,
    rationaleConfirmed:
      'Specifies a technical stack, platform, device target, or compliance requirement.',
  },

  // Responsibilities
  {
    category: 'responsibility',
    label: 'Client / stakeholder ownership',
    pattern:
      /\b(we will|we'll|i'll|i will|our team will|client will|owner:|you(?:'ll| will) handle|can you handle|we'll provide|recruit \d+|sign[\s-]?off|join the kickoff)\b/i,
    rationaleConfirmed:
      'States an explicit ownership commitment or requested split of responsibilities.',
  },

  // Deliverables
  {
    category: 'deliverable',
    label: 'Design / build deliverable',
    pattern:
      /\b(prototype|wireframes?|mockups?|landing page|client portal|portal|dashboard|staging deploy|deployment|docs|documentation|readout|report|slide deck|workshop|handoff|seo tags?|waitlist form|pricing section|hero section|onboarding flow|mvp)\b/i,
    rationaleConfirmed:
      'Names a concrete deliverable or artifact to be designed, built, or handed off.',
  },

  // Features
  {
    category: 'feature',
    label: 'Functional feature',
    pattern:
      /\b(login flow|auth(?:entication)?|sign[\s-]?in|sign[\s-]?up|sso|roles?|permissions?|csv export|export|search|filter|notifications?|email|payments?|billing|analytics|tracking|feedback sessions?|usability|api|webhook|cms)\b/i,
    rationaleConfirmed:
      'Names a functional capability or user-facing feature in the requested scope.',
  },
];

function extractTitle(rawText: string): {
  title: string;
  quote: string;
  startOffset: number;
  endOffset: number;
} | null {
  const regex = /^(?:subject|project|title|re)\s*:\s*([^\r\n]+)/im;
  const match = regex.exec(rawText);
  if (!match || match[1] === undefined) {
    return null;
  }
  const captured = match[1].trim();
  if (captured.length === 0) {
    return null;
  }
  const startOffset = match.index + match[0].indexOf(captured);
  const endOffset = startOffset + captured.length;
  const check = verifyQuoteSubstring(rawText, captured, startOffset, endOffset);
  if (!check.ok) {
    return null;
  }
  return {
    title: captured,
    quote: captured,
    startOffset,
    endOffset,
  };
}

function summarizeFromSpan(spans: SentenceSpan[], rawText: string): string {
  // Skip header lines like "Subject: ...", greetings like "Hi team," or "Hey!".
  const candidate = spans.find((span) => {
    const t = span.quote.trim();
    if (t.length < 25) return false;
    if (/^(subject|project|title|re)\s*:/i.test(t)) return false;
    if (/^(hi|hello|hey|dear)\b/i.test(t)) return false;
    return true;
  });
  if (!candidate) {
    return TO_BE_CONFIRMED;
  }
  const check = verifyQuoteSubstring(
    rawText,
    candidate.quote,
    candidate.startOffset,
    candidate.endOffset,
  );
  return check.ok ? candidate.quote : TO_BE_CONFIRMED;
}

/**
 * Deterministic analyzer:
 *   Pass 1: Exact vague-word lexicon scan with UTF-16 character offsets.
 *   Pass 2: Deterministic rule extraction grounded to sentence/clause substrings.
 *   Pass 3: Preset coverage check emitting explicit `Missing` items.
 *   Pass 4: Grounded `BriefDraft` synthesis defaulting ungrounded fields to "To be confirmed".
 *   Pass 5: Substring verification over every single returned quote.
 */
export function analyzeBrief(
  rawText: string,
  preset: RolePreset = 'web_app',
): AnalysisResult {
  const presetConfig = ROLE_PRESETS[preset];
  const sentences = segmentSentences(rawText);

  // Pass 1: Deterministic vague-word lexicon pass.
  const vagueFlags = runVagueLexiconPass(rawText);

  // Pass 2: Deterministic rule-based extraction pass.
  const extractedItems: ExtractedItem[] = [];
  const seenKeys = new Set<string>();
  let nextId = 1;

  const pushGroundedItem = (
    category: ItemCategory,
    status: ItemStatus,
    label: string,
    span: SentenceSpan,
    rationale: string,
  ) => {
    const key = `${category}|${span.startOffset}|${span.endOffset}|${label}`;
    if (seenKeys.has(key)) return;

    const check = verifyQuoteSubstring(
      rawText,
      span.quote,
      span.startOffset,
      span.endOffset,
    );
    if (!check.ok) {
      // Never emit an ungrounded quote.
      return;
    }

    seenKeys.add(key);
    extractedItems.push({
      id: `item-${nextId++}`,
      category,
      status,
      label,
      quote: span.quote,
      startOffset: span.startOffset,
      endOffset: span.endOffset,
      rationale,
    });
  };

  for (const span of sentences) {
    // Skip pure greeting / header lines from scope extraction unless they carry a real keyword.
    if (/^(hi|hello|hey|dear)\b[^.!?]{0,20}[,!]?$/i.test(span.quote.trim())) {
      continue;
    }
    if (/^(subject|project|title|re)\s*:/i.test(span.quote.trim())) {
      continue;
    }

    const overlappingVague = spanContainsVagueFlag(span, vagueFlags);

    for (const rule of EXTRACTION_RULES) {
      const match = rule.pattern.exec(span.quote);
      if (!match) continue;

      const hasVague = overlappingVague.length > 0;
      const status: ItemStatus =
        rule.forceUnclear || hasVague ? 'Unclear' : 'Confirmed';

      const vagueTerms = Array.from(
        new Set(overlappingVague.map((f) => `"${f.term}"`)),
      ).join(', ');

      const rationale = rule.forceUnclear
        ? rule.rationaleUnclear ?? 'Ambiguous requirement needing clarification.'
        : hasVague
          ? `${rule.rationaleConfirmed} Marked Unclear because it includes vague term(s): ${vagueTerms}.`
          : rule.rationaleConfirmed;

      // Tighten label slightly for matched token where helpful.
      const label =
        rule.category === 'constraint' && rule.label === 'Budget constraint'
          ? `Budget (${match[0].trim()})`
          : rule.label;

      pushGroundedItem(rule.category, status, label, span, rationale);
    }
  }

  // Pass 3: Check RolePreset expected deliverables & required slots.
  const deliverableChecklist: BriefDeliverableItem[] = [];
  const unresolvedFields: UnresolvedField[] = [];
  const clientQuestions: string[] = [];
  const addedQuestions = new Set<string>();

  const addQuestion = (q: string) => {
    const normalized = q.trim();
    if (!normalized || addedQuestions.has(normalized.toLowerCase())) return;
    addedQuestions.add(normalized.toLowerCase());
    clientQuestions.push(normalized);
  };

  for (const expected of presetConfig.expectedDeliverables) {
    const matchedItems = extractedItems.filter(
      (item) =>
        item.status !== 'Missing' &&
        expected.patterns.some((pattern) => pattern.test(item.quote)),
    );

    if (matchedItems.length === 0) {
      const missingId = `item-${nextId++}`;
      extractedItems.push({
        id: missingId,
        category: 'deliverable',
        status: 'Missing',
        label: expected.label,
        quote: '',
        startOffset: null,
        endOffset: null,
        rationale: `Expected for the "${presetConfig.name}" preset, but no matching evidence was found in the raw input.`,
      });

      deliverableChecklist.push({
        id: expected.id,
        label: expected.label,
        value: TO_BE_CONFIRMED,
        status: 'Missing',
        required: expected.required,
        sourceItemIds: [missingId],
      });

      unresolvedFields.push({
        field: `deliverables.${expected.id}`,
        value: TO_BE_CONFIRMED,
        reason: `Missing required deliverable: ${expected.label}.`,
      });
      addQuestion(expected.questionIfMissing);
    } else {
      const anyUnclear = matchedItems.some((item) => item.status === 'Unclear');
      const primary = matchedItems[0]!;
      deliverableChecklist.push({
        id: expected.id,
        label: expected.label,
        value: primary.quote,
        status: anyUnclear ? 'Unclear' : 'Confirmed',
        required: expected.required,
        sourceItemIds: matchedItems.map((m) => m.id),
      });

      if (anyUnclear) {
        addQuestion(
          `Please clarify concrete acceptance criteria for "${expected.label}" (${primary.quote}).`,
        );
      }
    }
  }

  // Check required non-deliverable slots (date, constraint, responsibility).
  for (const slot of presetConfig.requiredSlots) {
    const hasSlot = extractedItems.some(
      (item) => item.category === slot.field && item.status !== 'Missing',
    );
    if (!hasSlot) {
      extractedItems.push({
        id: `item-${nextId++}`,
        category: slot.field,
        status: 'Missing',
        label: slot.label,
        quote: '',
        startOffset: null,
        endOffset: null,
        rationale: `Expected ${slot.field} information for the "${presetConfig.name}" preset, but none was grounded in the input.`,
      });

      unresolvedFields.push({
        field: slot.field,
        value: TO_BE_CONFIRMED,
        reason: `No grounded ${slot.field} details found.`,
      });
      addQuestion(slot.questionIfMissing);
    } else {
      const onlyUnclear = extractedItems
        .filter((item) => item.category === slot.field && item.status !== 'Missing')
        .every((item) => item.status === 'Unclear');
      if (onlyUnclear) {
        unresolvedFields.push({
          field: slot.field,
          value: TO_BE_CONFIRMED,
          reason: `All detected ${slot.field} statements are vague or unbounded.`,
        });
        addQuestion(slot.questionIfMissing);
      }
    }
  }

  // Add one clarifying question per distinct vague term flagged.
  const distinctVagueTerms = Array.from(new Set(vagueFlags.map((f) => f.term)));
  for (const term of distinctVagueTerms) {
    const entry = getLexiconEntry(term);
    if (entry) {
      addQuestion(entry.clarifyingQuestion);
    }
  }

  // Pass 4: Build BriefDraft with strict "To be confirmed" defaults for ungrounded fields.
  const titleMatch = extractTitle(rawText);
  const projectTitle = titleMatch ? titleMatch.title : TO_BE_CONFIRMED;
  if (projectTitle === TO_BE_CONFIRMED) {
    unresolvedFields.unshift({
      field: 'projectTitle',
      value: TO_BE_CONFIRMED,
      reason: 'No explicit title line (e.g., "Project:" or "Subject:") was found.',
    });
    addQuestion('What is the official project title for this brief?');
  }

  const summary = summarizeFromSpan(sentences, rawText);
  if (summary === TO_BE_CONFIRMED) {
    unresolvedFields.push({
      field: 'summary',
      value: TO_BE_CONFIRMED,
      reason: 'No grounded summary sentence could be extracted from the raw input.',
    });
  }

  const groundedScope = extractedItems.filter(
    (item) => item.status !== 'Missing' && item.category !== 'date',
  );

  const scopeItems: BriefScopeItem[] =
    groundedScope.length > 0
      ? groundedScope.map((item) => ({
          id: `scope-${item.id}`,
          label: item.label,
          value: item.quote,
          status: item.status,
          sourceItemIds: [item.id],
        }))
      : [
          {
            id: 'scope-unresolved',
            label: 'Scope',
            value: TO_BE_CONFIRMED,
            status: 'Missing',
            sourceItemIds: [],
          },
        ];

  if (groundedScope.length === 0) {
    unresolvedFields.push({
      field: 'scopeItems',
      value: TO_BE_CONFIRMED,
      reason: 'No grounded scope items were detected in the raw input.',
    });
  }

  // Keep extractedItems ordered by source offset (with Missing items last).
  extractedItems.sort((a, b) => {
    if (a.status === 'Missing' && b.status !== 'Missing') return 1;
    if (a.status !== 'Missing' && b.status === 'Missing') return -1;
    if (a.startOffset !== null && b.startOffset !== null) {
      return a.startOffset - b.startOffset || a.id.localeCompare(b.id);
    }
    return a.id.localeCompare(b.id);
  });

  const briefDraft: BriefDraft = {
    projectTitle,
    summary,
    scopeItems,
    deliverablesChecklist: deliverableChecklist,
    clientQuestions,
    unresolvedFields,
  };

  // Pass 5: Strict substring verification over every quote + prompt-injection report.
  const verification = verifyGrounding(rawText, vagueFlags, extractedItems);
  const sanitization = sanitizePromptInput(rawText);

  return AnalysisResultSchema.parse({
    preset,
    analyzedAt: new Date().toISOString(),
    engineVersion: ENGINE_VERSION,
    rawTextLength: rawText.length,
    vagueFlags,
    extractedItems,
    briefDraft,
    verification,
    sanitization,
  });
}

/**
 * Exports a BriefDraft into clean Markdown suitable for sharing with a client.
 */
export function formatBriefDraftAsMarkdown(result: AnalysisResult): string {
  const { briefDraft, preset, verification, vagueFlags } = result;
  const presetName = ROLE_PRESETS[preset].name;

  const lines: string[] = [
    `# ${briefDraft.projectTitle}`,
    '',
    `- **Preset:** ${presetName}`,
    `- **Engine:** ${result.engineVersion}`,
    `- **Quote Grounding:** ${verification.validCount}/${verification.checkedCount} verified substrings`,
    '',
    '## Summary',
    briefDraft.summary,
    '',
    '## Scope Items',
    ...briefDraft.scopeItems.map(
      (item) => `- **[${item.status}] ${item.label}:** ${item.value}`,
    ),
    '',
    '## Deliverables Checklist',
    ...briefDraft.deliverablesChecklist.map((item) => {
      const box = item.status === 'Confirmed' ? '[x]' : '[ ]';
      return `- ${box} **${item.label}** (${item.status}) — ${item.value}`;
    }),
    '',
    '## Vague Terms Flagged',
    ...(vagueFlags.length > 0
      ? vagueFlags.map(
          (f) =>
            `- \`${f.term}\` ("${f.quote}" at [${f.startOffset}, ${f.endOffset})): ${f.whyRisky}`,
        )
      : ['- None detected.']),
    '',
    '## Client Questions',
    ...(briefDraft.clientQuestions.length > 0
      ? briefDraft.clientQuestions.map((q, idx) => `${idx + 1}. ${q}`)
      : ['- None.']),
    '',
    '## Unresolved Fields',
    ...(briefDraft.unresolvedFields.length > 0
      ? briefDraft.unresolvedFields.map(
          (u) => `- **${u.field}:** ${u.value} — ${u.reason}`,
        )
      : ['- None — all tracked fields are grounded.']),
  ];

  return lines.join('\n');
}
