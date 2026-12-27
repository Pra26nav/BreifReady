import { ENGINE_VERSION, analyzeBrief } from './analyze.js';
import { getLexiconEntry, runVagueLexiconPass } from './lexicon.js';
import { ROLE_PRESETS } from './presets.js';
import {
  MISSING_DECISION_KEYS,
  ReviewPayloadSchema,
  type GuardReport,
  type HallucinationGuardEvent,
  type MissingDecisionKey,
  type ModelUsage,
  type PrioritizedQuestion,
  type QuestionPriority,
  type RejectedClaim,
  type ReviewPayload,
} from './reviewSchemas.js';
import { sanitizePromptInput } from './sanitizer.js';
import {
  TO_BE_CONFIRMED,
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
import {
  verifyGrounding,
  verifyQuoteAgainstRawRequest,
  verifyQuoteSubstring,
} from './verify.js';

/**
 * Unverified candidate item emitted by an LLM adapter or deterministic extractor.
 * Every candidate passes through `applyAntiHallucinationGuard` before entering the brief.
 */
export interface CandidateExtractedItem {
  id: string;
  category: ItemCategory;
  status: ItemStatus;
  label: string;
  quote: string;
  startOffset: number | null;
  endOffset: number | null;
  rationale: string;
}

export interface ProviderExtractionOutput {
  provider: string;
  model: string;
  projectTitle: string | null;
  summary: string | null;
  items: CandidateExtractedItem[];
  promptTokens: number | null;
  completionTokens: number | null;
  totalTokens: number | null;
  estimatedCostUsd: number | null;
}

export interface ExtractorProvider {
  readonly providerName: string;
  readonly modelName: string;
  extract(
    rawRequest: string,
    preset: RolePreset,
  ): Promise<ProviderExtractionOutput>;
}

export interface GuardOptions {
  /**
   * When a candidate quote exists verbatim in `rawRequest` at a different offset
   * than claimed:
   * - `'downgrade'` (default): downgrade status to `'Unclear'` with repaired exact span.
   * - `'drop'`: drop the item completely from the brief.
   *
   * Quotes that do NOT appear verbatim anywhere in `rawRequest` are ALWAYS dropped.
   */
  onSpanMismatch?: 'downgrade' | 'drop';
}

export interface ExtractionServiceOptions {
  /**
   * Optional live LLM extractor provider. When omitted (or if it throws / fails),
   * the service automatically executes the deterministic fallback extractor.
   */
  provider?: ExtractorProvider;
  /**
   * Explicit reason recorded when running in fallback mode without a live provider.
   */
  fallbackReason?: string;
  guardOptions?: GuardOptions;
}

interface MissingDecisionSpec {
  key: MissingDecisionKey;
  category: ItemCategory;
  label: string;
  priority: QuestionPriority;
  question: string;
  reason: string;
  /** Patterns indicating the decision is explicitly addressed in rawRequest. */
  evidencePatterns: RegExp[];
  /** Extra condition: item counts as addressed if an item matches. */
  itemMatcher?: (item: ExtractedItem) => boolean;
}

const MISSING_DECISION_SPECS: MissingDecisionSpec[] = [
  {
    key: 'deadline',
    category: 'date',
    label: 'Target deadline & milestones',
    priority: 'high',
    question:
      'What is the exact launch deadline and any interim review milestones (replacing terms like "ASAP" or "soon")?',
    reason:
      'Without a concrete calendar deadline, capacity planning, sprint scoping, and delivery commitments cannot be locked.',
    evidencePatterns: [
      /\b(?:by|before|on|due|deadline[:\s]+)\s*(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+\d{1,2}(?:,\s*\d{4})?/i,
      /\b\d{4}-\d{2}-\d{2}\b/,
      /\b(?:within|in)\s+\d+\s+(?:business\s+)?(?:days?|weeks?|months?)\b/i,
      /\b(?:end of (?:the )?(?:week|month|quarter)|q[1-4](?:\s+\d{4})?)\b/i,
      /\b(?:by|on|before)\s+(?:monday|tuesday|wednesday|thursday|friday)\b/i,
    ],
    itemMatcher: (item) =>
      item.category === 'date' && item.status === 'Confirmed',
  },
  {
    key: 'pages',
    category: 'deliverable',
    label: 'Pages / core screens in scope',
    priority: 'high',
    question:
      'Which exact pages or core screens must be included in v1 (e.g., home, pricing, login, dashboard, settings)?',
    reason:
      'Unlisted pages or screens are the single most common driver of mid-project scope creep.',
    evidencePatterns: [
      /\b(pages?|screens?|views?|hero section|pricing section|faq|homepage|landing page|dashboard|admin panel|portal|settings page|onboarding flow|checkout)\b/i,
    ],
  },
  {
    key: 'features',
    category: 'feature',
    label: 'Required functional features',
    priority: 'high',
    question:
      'Which functional features are mandatory for v1 versus deferred to a later phase?',
    reason:
      'Clear v1 feature boundaries separate launch blockers from nice-to-have backlog items.',
    evidencePatterns: [
      /\b(login|auth(?:entication)?|sign[\s-]?in|sign[\s-]?up|sso|oauth|roles?|permissions?|export|csv|search|filter|waitlist|lead form|form|notifications?|payments?|billing|analytics|tracking|cms|api|webhook|integration|feedback sessions?)\b/i,
    ],
    itemMatcher: (item) =>
      item.category === 'feature' && item.status !== 'Missing',
  },
  {
    key: 'content_owner',
    category: 'responsibility',
    label: 'Content & asset owner',
    priority: 'medium',
    question:
      'Who owns delivering final copy, brand assets, images, and legal/compliance text—and by when?',
    reason:
      'Design and build schedules stall when copy, imagery, or brand assets lack a named owner.',
    evidencePatterns: [
      /\b(?:copy(?:writing)?|content|headlines?|brand(?:ing|\s+assets?|\s+colors?)|logo|images?|photography|sample\s+\w+)\b[^.!?\r\n]{0,60}\b(?:we will|we'll|i'll|i will|our team|client|owner|provide|send|supply|deliver|handle)\b/i,
      /\b(?:we will|we'll|i'll|i will|our team|client will|owner:?)\b[^.!?\r\n]{0,50}\b(?:copy(?:writing)?|content|headlines?|brand(?:ing|\s+assets?|\s+colors?)|logo|images?|photography|assets?|sample\s+\w+)\b/i,
      /\bcontent[\s_-]?owner\s*:/i,
    ],
  },
  {
    key: 'definition_of_done',
    category: 'constraint',
    label: 'Definition of done & acceptance criteria',
    priority: 'medium',
    question:
      'What exact acceptance criteria define "done" (tests passing, accessibility standard, browser support, staging approval, or handoff docs)?',
    reason:
      'Explicit sign-off criteria prevent subjective rework and disputes at final delivery.',
    evidencePatterns: [
      /\b(definition of done|acceptance criteria|sign[\s-]?off|qa|test(?:ing|s)?\s+pass(?:ing)?|wcag|lighthouse|browser support|staging deploy|handoff|documentation|docs|readout|success metric)\b/i,
    ],
  },
];

function findUniqueVerbatimSpan(
  rawRequest: string,
  quote: string,
): { startOffset: number; endOffset: number } | null {
  if (!quote || quote.length === 0) return null;
  const firstIdx = rawRequest.indexOf(quote);
  if (firstIdx === -1) return null;
  // Require uniqueness so we never silently attach a quote to the wrong occurrence.
  const secondIdx = rawRequest.indexOf(quote, firstIdx + 1);
  if (secondIdx !== -1) return null;
  return { startOffset: firstIdx, endOffset: firstIdx + quote.length };
}

/**
 * Hard anti-hallucination guard.
 *
 * For every non-Missing candidate item:
 * 1. Exact span verification: `rawRequest.slice(startOffset, endOffset) === quote`.
 * 2. If exact span fails:
 *    - If `quote` does NOT appear verbatim anywhere in `rawRequest` (or appears
 *      ambiguously multiple times), **DROP** the item so hallucinated quotes
 *      never enter the brief.
 *    - If `quote` appears verbatim at a unique different offset:
 *      - `onSpanMismatch === 'drop'`: drop the item.
 *      - `onSpanMismatch === 'downgrade'` (default): downgrade status to `'Unclear'`
 *        with the verified span and append a guard explanation to `rationale`.
 */
export function applyAntiHallucinationGuard(
  rawRequest: string,
  candidates: readonly CandidateExtractedItem[],
  options: GuardOptions = {},
): {
  confirmedItems: ExtractedItem[];
  unclearItems: ExtractedItem[];
  missingItems: ExtractedItem[];
  rejectedClaims: RejectedClaim[];
  hallucinationsCaught: number;
  guardReport: GuardReport;
} {
  const onSpanMismatch = options.onSpanMismatch ?? 'downgrade';
  const confirmedItems: ExtractedItem[] = [];
  const unclearItems: ExtractedItem[] = [];
  const missingItems: ExtractedItem[] = [];
  const rejectedClaims: RejectedClaim[] = [];
  const events: HallucinationGuardEvent[] = [];

  let inspectedCount = 0;
  let passedCount = 0;
  let downgradedCount = 0;
  let droppedCount = 0;

  const pushVerified = (item: ExtractedItem) => {
    if (item.status === 'Confirmed') {
      confirmedItems.push(item);
    } else if (item.status === 'Unclear') {
      unclearItems.push(item);
    } else {
      missingItems.push(item);
    }
  };

  for (const candidate of candidates) {
    if (candidate.status === 'Missing') {
      missingItems.push({
        id: candidate.id,
        category: candidate.category,
        status: 'Missing',
        label: candidate.label,
        quote: '',
        startOffset: null,
        endOffset: null,
        rationale: candidate.rationale,
      });
      continue;
    }

    inspectedCount += 1;

    // Case-sensitive exact span check first, then case-sensitive normalized substring check.
    const guardCheck = verifyQuoteAgainstRawRequest(
      rawRequest,
      candidate.quote,
      candidate.startOffset,
      candidate.endOffset,
    );

    if (guardCheck.ok) {
      passedCount += 1;
      pushVerified({
        id: candidate.id,
        category: candidate.category,
        status: candidate.status,
        label: candidate.label,
        quote: candidate.quote,
        startOffset: candidate.startOffset,
        endOffset: candidate.endOffset,
        rationale: candidate.rationale,
      });
      continue;
    }

    // Attempt unique verbatim substring relocation for span-drift cases only.
    const uniqueSpan =
      onSpanMismatch === 'downgrade'
        ? findUniqueVerbatimSpan(rawRequest, candidate.quote)
        : null;

    if (uniqueSpan) {
      downgradedCount += 1;
      const reason = `Anti-hallucination guard downgraded item to Unclear: claimed span [${candidate.startOffset}, ${candidate.endOffset}) failed exact verification (${guardCheck.reason}), relocated to unique verbatim span [${uniqueSpan.startOffset}, ${uniqueSpan.endOffset}).`;
      events.push({
        itemId: candidate.id,
        label: candidate.label,
        category: candidate.category,
        originalStatus: candidate.status,
        originalQuote: candidate.quote,
        originalStartOffset: candidate.startOffset,
        originalEndOffset: candidate.endOffset,
        action: 'downgraded_to_unclear',
        repairedStartOffset: uniqueSpan.startOffset,
        repairedEndOffset: uniqueSpan.endOffset,
        reason,
      });
      unclearItems.push({
        id: candidate.id,
        category: candidate.category,
        status: 'Unclear',
        label: candidate.label,
        quote: candidate.quote,
        startOffset: uniqueSpan.startOffset,
        endOffset: uniqueSpan.endOffset,
        rationale: `${candidate.rationale} [Guard: downgraded to Unclear due to span mismatch.]`,
      });
      continue;
    }

    // Fabricated, case-mismatched, altered, or unlocatable quote -> HARD REJECT into rejectedClaims.
    droppedCount += 1;
    const reason =
      onSpanMismatch === 'drop'
        ? `Anti-hallucination guard rejected claim: ${guardCheck.reason}`
        : `Anti-hallucination guard rejected claim (${guardCheck.mode}): ${guardCheck.reason}`;
    rejectedClaims.push({
      itemId: candidate.id,
      label: candidate.label,
      category: candidate.category,
      originalStatus: candidate.status,
      quote: candidate.quote,
      startOffset: candidate.startOffset,
      endOffset: candidate.endOffset,
      reason,
    });
    events.push({
      itemId: candidate.id,
      label: candidate.label,
      category: candidate.category,
      originalStatus: candidate.status,
      originalQuote: candidate.quote,
      originalStartOffset: candidate.startOffset,
      originalEndOffset: candidate.endOffset,
      action: 'dropped',
      repairedStartOffset: null,
      repairedEndOffset: null,
      reason,
    });
  }

  return {
    confirmedItems,
    unclearItems,
    missingItems,
    rejectedClaims,
    hallucinationsCaught: rejectedClaims.length,
    guardReport: {
      enforced: true,
      inspectedCount,
      passedCount,
      downgradedCount,
      droppedCount,
      hallucinationsCaught: rejectedClaims.length,
      rejectedClaims,
      events,
    },
  };
}

/**
 * Evaluates the 5 canonical missing decisions (`pages`, `features`, `content_owner`,
 * `deadline`, `definition_of_done`) against verified items and rawRequest.
 */
export function evaluateMissingDecisions(
  rawRequest: string,
  verifiedItems: readonly ExtractedItem[],
): {
  missingDecisions: MissingDecisionKey[];
  decisionMissingItems: ExtractedItem[];
} {
  const missingDecisions: MissingDecisionKey[] = [];
  const decisionMissingItems: ExtractedItem[] = [];

  for (const spec of MISSING_DECISION_SPECS) {
    const matchedByItem = spec.itemMatcher
      ? verifiedItems.some((item) => spec.itemMatcher!(item))
      : false;

    const matchedByText = spec.evidencePatterns.some((pattern) =>
      pattern.test(rawRequest),
    );

    if (!matchedByItem && !matchedByText) {
      missingDecisions.push(spec.key);
      decisionMissingItems.push({
        id: `missing-decision-${spec.key}`,
        category: spec.category,
        status: 'Missing',
        label: spec.label,
        quote: '',
        startOffset: null,
        endOffset: null,
        rationale: `Missing canonical decision "${spec.key}": ${spec.reason}`,
      });
    }
  }

  return { missingDecisions, decisionMissingItems };
}

const PRIORITY_WEIGHT: Record<QuestionPriority, number> = {
  high: 0,
  medium: 1,
  low: 2,
};

/**
 * Produces a deduplicated, prioritized list of client questions ranked by delivery risk.
 */
export function buildPrioritizedQuestions(args: {
  missingDecisions: readonly MissingDecisionKey[];
  vagueFlags: readonly VagueFlag[];
  unclearItems: readonly ExtractedItem[];
  presetMissingItems: readonly ExtractedItem[];
  unresolvedFields: readonly UnresolvedField[];
  preset: RolePreset;
}): PrioritizedQuestion[] {
  const questions: Array<Omit<PrioritizedQuestion, 'id' | 'rank'>> = [];
  const seen = new Set<string>();

  const pushUnique = (entry: Omit<PrioritizedQuestion, 'id' | 'rank'>) => {
    const key = entry.question.trim().toLowerCase();
    if (!key || seen.has(key)) return;
    seen.add(key);
    questions.push(entry);
  };

  // 1. Missing canonical decisions first, ordered by the active RolePreset's priority weights.
  const presetConfig = ROLE_PRESETS[args.preset];
  const orderedMissingKeys = [...args.missingDecisions].sort((a, b) => {
    const idxA = presetConfig.decisionPriorityOrder.indexOf(a);
    const idxB = presetConfig.decisionPriorityOrder.indexOf(b);
    return (idxA === -1 ? 99 : idxA) - (idxB === -1 ? 99 : idxB);
  });

  for (const decisionKey of orderedMissingKeys) {
    const spec = MISSING_DECISION_SPECS.find((s) => s.key === decisionKey);
    if (!spec) continue;
    const presetPriority = presetConfig.decisionPriority[decisionKey] ?? spec.priority;
    pushUnique({
      priority: presetPriority,
      question: spec.question,
      reason: `${spec.reason} (Priority: ${presetPriority} for ${presetConfig.name} preset.)`,
      source: 'missing_decision',
      missingDecisionKey: spec.key,
      relatedItemId: `missing-decision-${spec.key}`,
      relatedTerm: null,
    });
  }

  // 2. Vague lexicon terms flagged in rawRequest.
  const seenTerms = new Set<string>();
  for (const flag of args.vagueFlags) {
    if (seenTerms.has(flag.term)) continue;
    seenTerms.add(flag.term);
    const entry = getLexiconEntry(flag.term);
    if (!entry) continue;
    pushUnique({
      priority: flag.term === 'ASAP' ? 'high' : 'medium',
      question: entry.clarifyingQuestion,
      reason: entry.whyRisky,
      source: 'vague_flag',
      missingDecisionKey: flag.term === 'ASAP' ? 'deadline' : null,
      relatedItemId: null,
      relatedTerm: flag.term,
    });
  }

  // 3. Preset-specific missing deliverables/slots.
  for (const item of args.presetMissingItems) {
    if (item.id.startsWith('missing-decision-')) continue;
    const expected = presetConfig.expectedDeliverables.find(
      (d) => d.label === item.label,
    );
    const slot = presetConfig.requiredSlots.find((s) => s.label === item.label);
    const questionText =
      expected?.questionIfMissing ??
      slot?.questionIfMissing ??
      `Please confirm details for "${item.label}".`;
    pushUnique({
      priority: expected?.required ? 'medium' : 'low',
      question: questionText,
      reason: item.rationale,
      source: 'preset_gap',
      missingDecisionKey: null,
      relatedItemId: item.id,
      relatedTerm: null,
    });
  }

  // 4. Unclear items produced by guard downgrade or vague terms.
  for (const item of args.unclearItems) {
    if (!item.rationale.includes('Guard:')) continue;
    pushUnique({
      priority: 'high',
      question: `Please re-confirm the exact wording and acceptance criteria for "${item.label}" (${item.quote}).`,
      reason: 'Quote span failed exact verification and was downgraded by the anti-hallucination guard.',
      source: 'unclear_item',
      missingDecisionKey: null,
      relatedItemId: item.id,
      relatedTerm: null,
    });
  }

  // 5. Missing project title / unresolved draft metadata (low priority polish).
  if (args.unresolvedFields.some((u) => u.field === 'projectTitle')) {
    pushUnique({
      priority: 'low',
      question: 'What is the official project title to place on the approved brief?',
      reason: 'No explicit title line (e.g., "Project:" or "Subject:") was found in the raw request.',
      source: 'unresolved_field',
      missingDecisionKey: null,
      relatedItemId: null,
      relatedTerm: null,
    });
  }

  questions.sort((a, b) => PRIORITY_WEIGHT[a.priority] - PRIORITY_WEIGHT[b.priority]);

  return questions.map((entry, idx) => ({
    id: `q-${idx + 1}`,
    rank: idx + 1,
    ...entry,
  }));
}

function buildGroundedBriefDraft(args: {
  rawRequest: string;
  preset: RolePreset;
  projectTitle: string | null;
  summary: string | null;
  confirmedItems: readonly ExtractedItem[];
  unclearItems: readonly ExtractedItem[];
  missingItems: readonly ExtractedItem[];
  missingDecisions: readonly MissingDecisionKey[];
  prioritizedQuestions: readonly PrioritizedQuestion[];
}): BriefDraft {
  const verifiedGrounded = [...args.confirmedItems, ...args.unclearItems];
  const presetConfig = ROLE_PRESETS[args.preset];

  // Ground projectTitle & summary strictly: never allow unverified strings into the draft.
  const projectTitle =
    args.projectTitle &&
    args.projectTitle.trim().length > 0 &&
    args.rawRequest.includes(args.projectTitle.trim())
      ? args.projectTitle.trim()
      : TO_BE_CONFIRMED;

  const summary =
    args.summary &&
    args.summary.trim().length > 0 &&
    args.rawRequest.includes(args.summary.trim())
      ? args.summary.trim()
      : TO_BE_CONFIRMED;

  const unresolvedFields: UnresolvedField[] = [];
  if (projectTitle === TO_BE_CONFIRMED) {
    unresolvedFields.push({
      field: 'projectTitle',
      value: TO_BE_CONFIRMED,
      reason: 'No verified project title was found verbatim in rawRequest.',
    });
  }
  if (summary === TO_BE_CONFIRMED) {
    unresolvedFields.push({
      field: 'summary',
      value: TO_BE_CONFIRMED,
      reason: 'No verified project summary was found verbatim in rawRequest.',
    });
  }

  for (const decisionKey of args.missingDecisions) {
    unresolvedFields.push({
      field: decisionKey,
      value: TO_BE_CONFIRMED,
      reason: `Canonical decision "${decisionKey}" is not resolved in rawRequest.`,
    });
  }

  const scopeCandidates = verifiedGrounded.filter(
    (item) => item.category !== 'date',
  );
  const scopeItems: BriefScopeItem[] =
    scopeCandidates.length > 0
      ? scopeCandidates.map((item) => ({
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

  if (scopeCandidates.length === 0) {
    unresolvedFields.push({
      field: 'scopeItems',
      value: TO_BE_CONFIRMED,
      reason: 'No verified scope items remained after anti-hallucination verification.',
    });
  }

  const deliverablesChecklist: BriefDeliverableItem[] =
    presetConfig.expectedDeliverables.map((expected) => {
      const matched = verifiedGrounded.filter((item) =>
        expected.patterns.some((pattern) => pattern.test(item.quote)),
      );
      if (matched.length === 0) {
        return {
          id: expected.id,
          label: expected.label,
          value: TO_BE_CONFIRMED,
          status: 'Missing',
          required: expected.required,
          sourceItemIds: args.missingItems
            .filter((m) => m.label === expected.label)
            .map((m) => m.id),
        };
      }
      const anyUnclear = matched.some((m) => m.status === 'Unclear');
      return {
        id: expected.id,
        label: expected.label,
        value: matched[0]!.quote,
        status: anyUnclear ? 'Unclear' : 'Confirmed',
        required: expected.required,
        sourceItemIds: matched.map((m) => m.id),
      };
    });

  return {
    projectTitle,
    summary,
    scopeItems,
    deliverablesChecklist,
    clientQuestions: args.prioritizedQuestions.map((q) => q.question),
    unresolvedFields,
  };
}

/**
 * Built-in deterministic fallback extractor. Works offline with zero LLM API keys.
 */
export function createDeterministicExtractor(): ExtractorProvider {
  return {
    providerName: 'briefready-local',
    modelName: 'deterministic-rules-v1',
    async extract(
      rawRequest: string,
      preset: RolePreset,
    ): Promise<ProviderExtractionOutput> {
      const analysis = analyzeBrief(rawRequest, preset);
      return {
        provider: 'briefready-local',
        model: 'deterministic-rules-v1',
        projectTitle:
          analysis.briefDraft.projectTitle === TO_BE_CONFIRMED
            ? null
            : analysis.briefDraft.projectTitle,
        summary:
          analysis.briefDraft.summary === TO_BE_CONFIRMED
            ? null
            : analysis.briefDraft.summary,
        items: analysis.extractedItems,
        promptTokens: 0,
        completionTokens: 0,
        totalTokens: 0,
        estimatedCostUsd: 0,
      };
    },
  };
}

function nowMs(): number {
  return typeof performance !== 'undefined' && typeof performance.now === 'function'
    ? performance.now()
    : Date.now();
}

/**
 * Core BriefReady extraction service.
 *
 * Accepts a pasted `rawRequest` and optional `RolePreset`, executes the configured
 * LLM provider (falling back automatically to the deterministic extractor when no
 * live key/provider is present or if the provider fails), runs the deterministic
 * vague-word lexicon pass, enforces the hard anti-hallucination guard, emits
 * missing canonical decisions (`pages`, `features`, `content_owner`, `deadline`,
 * `definition_of_done`), produces a prioritized client-question list, and records
 * complete AI/model usage metadata.
 */
export async function extractBriefReview(
  input: { rawRequest: string; preset?: RolePreset },
  options: ExtractionServiceOptions = {},
): Promise<ReviewPayload> {
  const startMs = nowMs();
  const presetExplicit = input.preset !== undefined;
  const preset: RolePreset = input.preset ?? 'web_app';
  const rawRequest = input.rawRequest;

  if (!rawRequest || rawRequest.trim().length === 0) {
    throw new Error('rawRequest cannot be empty.');
  }

  // Always run the deterministic vague-word lexicon pass on untouched rawRequest.
  const vagueFlags = runVagueLexiconPass(rawRequest);

  // Neutralize instruction-override phrases into inert data before sending text to extractors.
  const sanitization = sanitizePromptInput(rawRequest);
  const extractorInput = sanitization.sanitizedText;

  const fallbackExtractor = createDeterministicExtractor();
  let output: ProviderExtractionOutput;
  let usageMode: ModelUsage['mode'] = 'deterministic_fallback';
  let usedFallback = true;
  let fallbackReason: string | null =
    options.fallbackReason ?? 'No live LLM API key configured.';

  if (options.provider) {
    try {
      output = await options.provider.extract(extractorInput, preset);
      usageMode = 'llm';
      usedFallback = false;
      fallbackReason = null;
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      output = await fallbackExtractor.extract(extractorInput, preset);
      usageMode = 'llm_with_fallback';
      usedFallback = true;
      fallbackReason = `Primary provider "${options.provider.providerName}" failed (${message}); fell back to deterministic extractor.`;
    }
  } else {
    output = await fallbackExtractor.extract(extractorInput, preset);
  }

  // Hard anti-hallucination guard over every candidate item.
  const guarded = applyAntiHallucinationGuard(
    rawRequest,
    output.items,
    options.guardOptions,
  );

  // Evaluate canonical missing decisions against verified items & rawRequest.
  const verifiedNonMissing = [
    ...guarded.confirmedItems,
    ...guarded.unclearItems,
  ];
  const { missingDecisions, decisionMissingItems } = evaluateMissingDecisions(
    rawRequest,
    verifiedNonMissing,
  );

  const allMissingItems = [...guarded.missingItems, ...decisionMissingItems];

  const tempDraft = buildGroundedBriefDraft({
    rawRequest,
    preset,
    projectTitle: output.projectTitle,
    summary: output.summary,
    confirmedItems: guarded.confirmedItems,
    unclearItems: guarded.unclearItems,
    missingItems: allMissingItems,
    missingDecisions,
    prioritizedQuestions: [],
  });

  const prioritizedQuestions = buildPrioritizedQuestions({
    missingDecisions,
    vagueFlags,
    unclearItems: guarded.unclearItems,
    presetMissingItems: allMissingItems,
    unresolvedFields: tempDraft.unresolvedFields,
    preset,
  });

  const briefDraft: BriefDraft = {
    ...tempDraft,
    clientQuestions: prioritizedQuestions.map((q) => q.question),
  };

  const verification = verifyGrounding(rawRequest, vagueFlags, [
    ...guarded.confirmedItems,
    ...guarded.unclearItems,
    ...allMissingItems,
  ]);

  const latencyMs = Math.max(0, Math.round((nowMs() - startMs) * 100) / 100);

  const modelUsage: ModelUsage = {
    mode: usageMode,
    provider: output.provider,
    model: output.model,
    usedFallback,
    fallbackReason,
    promptTokens: output.promptTokens,
    completionTokens: output.completionTokens,
    totalTokens:
      output.totalTokens ??
      (output.promptTokens !== null && output.completionTokens !== null
        ? output.promptTokens + output.completionTokens
        : null),
    estimatedCostUsd: output.estimatedCostUsd,
    latencyMs,
  };

  // Sanity guarantee: missingDecisions only uses canonical keys.
  const orderedMissingDecisions = MISSING_DECISION_KEYS.filter((k) =>
    missingDecisions.includes(k),
  );

  return ReviewPayloadSchema.parse({
    preset,
    presetExplicit,
    analyzedAt: new Date().toISOString(),
    engineVersion: ENGINE_VERSION,
    rawRequestLength: rawRequest.length,
    confirmedItems: guarded.confirmedItems,
    unclearItems: guarded.unclearItems,
    missingItems: allMissingItems,
    missingDecisions: orderedMissingDecisions,
    vagueFlags,
    prioritizedQuestions,
    briefDraft,
    guardReport: guarded.guardReport,
    rejectedClaims: guarded.rejectedClaims,
    hallucinationsCaught: guarded.hallucinationsCaught,
    sanitization,
    verification,
    modelUsage,
  });
}

/**
 * Formats a ReviewPayload brief draft into shareable Markdown.
 */
export function formatReviewAsMarkdown(payload: ReviewPayload): string {
  const presetName = ROLE_PRESETS[payload.preset].name;
  const lines: string[] = [
    `# ${payload.briefDraft.projectTitle}`,
    '',
    `- **Preset:** ${presetName}`,
    `- **Model:** ${payload.modelUsage.provider} / ${payload.modelUsage.model} (${payload.modelUsage.mode})`,
    `- **Quote Verification:** ${payload.verification.validCount}/${payload.verification.checkedCount} verified substrings`,
    `- **Guard Actions:** ${payload.guardReport.droppedCount} dropped, ${payload.guardReport.downgradedCount} downgraded`,
    '',
    '## Summary',
    payload.briefDraft.summary,
    '',
    `## Confirmed (${payload.confirmedItems.length})`,
    ...(payload.confirmedItems.length > 0
      ? payload.confirmedItems.map((i) => `- **${i.label}:** "${i.quote}"`)
      : ['- None yet.']),
    '',
    `## Unclear (${payload.unclearItems.length})`,
    ...(payload.unclearItems.length > 0
      ? payload.unclearItems.map((i) => `- **${i.label}:** "${i.quote}" — ${i.rationale}`)
      : ['- None.']),
    '',
    `## Missing (${payload.missingItems.length})`,
    ...(payload.missingItems.length > 0
      ? payload.missingItems.map((i) => `- **${i.label}** — ${i.rationale}`)
      : ['- None.']),
    '',
    '## Prioritized Client Questions',
    ...(payload.prioritizedQuestions.length > 0
      ? payload.prioritizedQuestions.map(
          (q) => `${q.rank}. **[${q.priority.toUpperCase()}]** ${q.question}`,
        )
      : ['- None.']),
    '',
    '## Unresolved Fields',
    ...(payload.briefDraft.unresolvedFields.length > 0
      ? payload.briefDraft.unresolvedFields.map(
          (u) => `- **${u.field}:** ${u.value} — ${u.reason}`,
        )
      : ['- None.']),
  ];
  return lines.join('\n');
}
