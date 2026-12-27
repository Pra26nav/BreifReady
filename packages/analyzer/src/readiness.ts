import {
  INDUSTRY_PRESETS,
  evaluateIndustryChecklist,
  type IndustryChecklistEvaluation,
  type IndustryPreset,
} from './industryPresets.js';
import {
  MISSING_DECISION_KEYS,
  type RejectedClaim,
  type ReviewPayload,
} from './reviewSchemas.js';
import type { ExtractedItem, RolePreset, VagueFlag } from './schemas.js';

export type AmbiguityRiskCategory =
  | 'scope_creep'
  | 'unpaid_revision'
  | 'timeline_slip';

export type ReadinessBand = 'ready' | 'needs_clarification' | 'blocked';

export interface AmbiguityLineItem {
  id: string;
  kind: 'unclear_item' | 'missing_item' | 'rejected_claim' | 'vague_flag';
  label: string;
  riskCategory: AmbiguityRiskCategory;
  baseMinHours: number;
  baseMaxHours: number;
  multiplier: number;
  estimatedMinHours: number;
  estimatedMaxHours: number;
  formula: string;
  reason: string;
}

export interface CategoryHourRange {
  count: number;
  minHours: number;
  maxHours: number;
}

export interface CostOfAmbiguityReport {
  preset: RolePreset;
  multiplier: number;
  totalMinHours: number;
  totalMaxHours: number;
  byCategory: Record<AmbiguityRiskCategory, CategoryHourRange>;
  items: AmbiguityLineItem[];
  disclaimer: string;
}

export interface BriefReadinessBreakdown {
  verifiedCoverageScore: number;
  verifiedCoverageMax: 40;
  verifiedRatio: number;
  groundedShare: number;
  canonicalDecisionsScore: number;
  canonicalDecisionsMax: 40;
  resolvedDecisionsCount: number;
  totalDecisionsCount: number;
  hygieneScore: number;
  hygieneMax: 20;
  unclearPenalty: number;
  missingPenalty: number;
  quarantinedPenalty: number;
  unclearCount: number;
  missingCount: number;
  quarantinedCount: number;
  formula: string;
}

export interface BriefReadinessReport {
  score: number;
  previousScore: number | null;
  delta: number | null;
  band: ReadinessBand;
  industryPreset: IndustryPreset | null;
  industryChecklist: IndustryChecklistEvaluation | null;
  breakdown: BriefReadinessBreakdown;
  costOfAmbiguity: CostOfAmbiguityReport;
}

const PRESET_MULTIPLIERS: Record<RolePreset, number> = {
  web_app: 1.25,
  landing_page: 1.0,
  design_sprint: 0.85,
};

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function clamp100(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)));
}

function mapItemToRiskCategory(item: ExtractedItem): AmbiguityRiskCategory {
  if (
    item.category === 'date' ||
    item.id === 'missing-decision-deadline'
  ) {
    return 'timeline_slip';
  }
  if (item.status === 'Unclear' && item.rationale.includes('Guard:')) {
    return 'unpaid_revision';
  }
  return 'scope_creep';
}

function mapVagueFlagToRiskCategory(flag: VagueFlag): AmbiguityRiskCategory {
  const lower = flag.term.toLowerCase();
  if (lower === 'asap' || lower === 'quickly') {
    return 'timeline_slip';
  }
  if (lower === 'modern' || lower === 'clean' || lower === 'user-friendly') {
    return 'unpaid_revision';
  }
  return 'scope_creep';
}

function buildLineItem(args: {
  id: string;
  kind: AmbiguityLineItem['kind'];
  label: string;
  riskCategory: AmbiguityRiskCategory;
  baseMinHours: number;
  baseMaxHours: number;
  multiplier: number;
  preset: RolePreset;
  reason: string;
}): AmbiguityLineItem {
  const estimatedMinHours = round1(args.baseMinHours * args.multiplier);
  const estimatedMaxHours = round1(args.baseMaxHours * args.multiplier);
  return {
    id: args.id,
    kind: args.kind,
    label: args.label,
    riskCategory: args.riskCategory,
    baseMinHours: args.baseMinHours,
    baseMaxHours: args.baseMaxHours,
    multiplier: args.multiplier,
    estimatedMinHours,
    estimatedMaxHours,
    formula: `${args.baseMinHours}–${args.baseMaxHours}h * ${args.multiplier} (${args.preset}) = ${estimatedMinHours}–${estimatedMaxHours}h`,
    reason: args.reason,
  };
}

/**
 * Computes an inspectable Cost of Ambiguity hour-range estimate across all
 * unresolved items (`unclearItems`, `missingItems`, `rejectedClaims`, and `vagueFlags`).
 */
export function calculateCostOfAmbiguity(
  payload: Pick<
    ReviewPayload,
    'preset' | 'unclearItems' | 'missingItems' | 'vagueFlags'
  > & { rejectedClaims?: readonly RejectedClaim[] },
  options: { industryPreset?: IndustryPreset | null } = {},
): CostOfAmbiguityReport {
  const multiplier = options.industryPreset
    ? INDUSTRY_PRESETS[options.industryPreset].multiplier
    : PRESET_MULTIPLIERS[payload.preset];
  const lineItems: AmbiguityLineItem[] = [];

  for (const item of payload.missingItems) {
    const isCanonicalOrDeliverable =
      item.id.startsWith('missing-decision-') || item.category === 'deliverable';
    lineItems.push(
      buildLineItem({
        id: item.id,
        kind: 'missing_item',
        label: item.label,
        riskCategory: mapItemToRiskCategory(item),
        baseMinHours: isCanonicalOrDeliverable ? 4 : 3,
        baseMaxHours: isCanonicalOrDeliverable ? 8 : 6,
        multiplier,
        preset: payload.preset,
        reason: 'Missing requirement creates rework/clarification exposure before build.',
      }),
    );
  }

  for (const item of payload.unclearItems) {
    lineItems.push(
      buildLineItem({
        id: item.id,
        kind: 'unclear_item',
        label: item.label,
        riskCategory: mapItemToRiskCategory(item),
        baseMinHours: 2,
        baseMaxHours: 5,
        multiplier,
        preset: payload.preset,
        reason: 'Unclear requirement requires stakeholder clarification before sign-off.',
      }),
    );
  }

  for (const claim of payload.rejectedClaims ?? []) {
    lineItems.push(
      buildLineItem({
        id: `rejected-${claim.itemId}`,
        kind: 'rejected_claim',
        label: claim.label,
        riskCategory: 'unpaid_revision',
        baseMinHours: 2,
        baseMaxHours: 4,
        multiplier,
        preset: payload.preset,
        reason: 'Quarantined claim failed quote verification and cannot be assumed confirmed.',
      }),
    );
  }

  for (let i = 0; i < payload.vagueFlags.length; i++) {
    const flag = payload.vagueFlags[i]!;
    lineItems.push(
      buildLineItem({
        id: `vague-${flag.term}-${flag.startOffset}-${i}`,
        kind: 'vague_flag',
        label: `Vague term: "${flag.quote}"`,
        riskCategory: mapVagueFlagToRiskCategory(flag),
        baseMinHours: 1,
        baseMaxHours: 3,
        multiplier,
        preset: payload.preset,
        reason: flag.whyRisky,
      }),
    );
  }

  const byCategory: Record<AmbiguityRiskCategory, CategoryHourRange> = {
    scope_creep: { count: 0, minHours: 0, maxHours: 0 },
    unpaid_revision: { count: 0, minHours: 0, maxHours: 0 },
    timeline_slip: { count: 0, minHours: 0, maxHours: 0 },
  };

  let totalMinHours = 0;
  let totalMaxHours = 0;

  for (const entry of lineItems) {
    totalMinHours = round1(totalMinHours + entry.estimatedMinHours);
    totalMaxHours = round1(totalMaxHours + entry.estimatedMaxHours);
    const bucket = byCategory[entry.riskCategory];
    bucket.count += 1;
    bucket.minHours = round1(bucket.minHours + entry.estimatedMinHours);
    bucket.maxHours = round1(bucket.maxHours + entry.estimatedMaxHours);
  }

  return {
    preset: payload.preset,
    multiplier,
    totalMinHours,
    totalMaxHours,
    byCategory,
    items: lineItems,
    disclaimer:
      'Inspectable heuristic hour ranges (baseHours * presetMultiplier). No hidden billing rates or claims.',
  };
}

/**
 * Computes the deterministic Brief Readiness Meter (0–100), optional
 * `previousScore` / `delta` movement after replies, and Cost of Ambiguity report.
 */
export function computeBriefReadiness(
  payload: Pick<
    ReviewPayload,
    | 'preset'
    | 'confirmedItems'
    | 'unclearItems'
    | 'missingItems'
    | 'missingDecisions'
    | 'vagueFlags'
    | 'verification'
  > & {
    rejectedClaims?: readonly RejectedClaim[];
    hallucinationsCaught?: number;
  },
  options: {
    previousScore?: number | null;
    industryPreset?: IndustryPreset | null;
    rawText?: string;
  } = {},
): BriefReadinessReport {
  const confirmedCount = payload.confirmedItems.length;
  const unclearCount = payload.unclearItems.length;
  const missingCount = payload.missingItems.length;
  const quarantinedCount = Math.max(
    payload.rejectedClaims?.length ?? 0,
    payload.hallucinationsCaught ?? 0,
  );
  const totalTracked = confirmedCount + unclearCount + missingCount;

  const verifiedRatio =
    payload.verification.checkedCount > 0
      ? payload.verification.validCount / payload.verification.checkedCount
      : 0;
  const groundedShare = totalTracked > 0 ? confirmedCount / totalTracked : 0;
  const verifiedCoverageScore = Math.round(
    40 * (0.5 * verifiedRatio + 0.5 * groundedShare),
  );

  const industryPreset = options.industryPreset ?? null;
  const industryChecklist =
    industryPreset && options.rawText !== undefined
      ? evaluateIndustryChecklist(options.rawText, industryPreset)
      : null;

  const baseTotalDecisions = MISSING_DECISION_KEYS.length;
  const baseResolvedDecisions = Math.max(
    0,
    baseTotalDecisions - payload.missingDecisions.length,
  );
  const totalDecisionsCount = industryChecklist
    ? baseTotalDecisions + industryChecklist.totalCount
    : baseTotalDecisions;
  const resolvedDecisionsCount = industryChecklist
    ? baseResolvedDecisions + industryChecklist.resolvedCount
    : baseResolvedDecisions;
  const canonicalDecisionsScore = Math.round(
    (resolvedDecisionsCount / totalDecisionsCount) * 40,
  );

  const unclearPenalty = unclearCount * 4;
  const missingPenalty = missingCount * 5;
  const quarantinedPenalty = quarantinedCount * 6;
  const hygieneScore = Math.max(
    0,
    20 - unclearPenalty - missingPenalty - quarantinedPenalty,
  );

  const score = clamp100(
    verifiedCoverageScore + canonicalDecisionsScore + hygieneScore,
  );
  const previousScore =
    typeof options.previousScore === 'number' ? options.previousScore : null;
  const delta = previousScore !== null ? score - previousScore : null;

  const band: ReadinessBand =
    score >= 80 ? 'ready' : score >= 50 ? 'needs_clarification' : 'blocked';

  return {
    score,
    previousScore,
    delta,
    band,
    industryPreset,
    industryChecklist,
    breakdown: {
      verifiedCoverageScore,
      verifiedCoverageMax: 40,
      verifiedRatio: round1(verifiedRatio * 100),
      groundedShare: round1(groundedShare * 100),
      canonicalDecisionsScore,
      canonicalDecisionsMax: 40,
      resolvedDecisionsCount,
      totalDecisionsCount,
      hygieneScore,
      hygieneMax: 20,
      unclearPenalty,
      missingPenalty,
      quarantinedPenalty,
      unclearCount,
      missingCount,
      quarantinedCount,
      formula:
        'verifiedCoverage(0-40) + canonicalDecisions(0-40) + hygiene(max(0, 20 - 4*unclear - 5*missing - 6*quarantined))',
    },
    costOfAmbiguity: calculateCostOfAmbiguity(payload, { industryPreset }),
  };
}
