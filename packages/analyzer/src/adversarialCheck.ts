import { z } from 'zod';
import {
  evaluateIndustryChecklist,
  type IndustryPreset,
} from './industryPresets.js';
import type { ReviewPayload } from './reviewSchemas.js';
import type { ExtractedItem, VagueFlag } from './schemas.js';

export const DisagreementKindSchema = z.enum([
  'missed_constraint',
  'hidden_assumption',
  'pass1_disagreement',
]);
export type DisagreementKind = z.infer<typeof DisagreementKindSchema>;

export const DisagreementSeveritySchema = z.enum(['high', 'medium', 'low']);
export type DisagreementSeverity = z.infer<typeof DisagreementSeveritySchema>;

export const AdversarialFindingSchema = z.object({
  id: z.string().min(1),
  kind: DisagreementKindSchema,
  severity: DisagreementSeveritySchema,
  title: z.string().min(1),
  detail: z.string().min(1),
  evidenceQuote: z.string().nullable(),
  startOffset: z.number().int().nonnegative().nullable(),
  endOffset: z.number().int().positive().nullable(),
  relatedItemId: z.string().nullable(),
  recommendation: z.string().min(1),
});
export type AdversarialFinding = z.infer<typeof AdversarialFindingSchema>;

export const AdversarialCheckReportSchema = z.object({
  mode: z.enum(['critic_provider', 'deterministic_rule_fallback']),
  provider: z.string().min(1),
  passedWithoutDisagreements: z.boolean(),
  disagreementCount: z.number().int().nonnegative(),
  missedConstraintCount: z.number().int().nonnegative(),
  hiddenAssumptionCount: z.number().int().nonnegative(),
  findings: z.array(AdversarialFindingSchema),
});
export type AdversarialCheckReport = z.infer<typeof AdversarialCheckReportSchema>;

export interface AdversarialCriticProvider {
  readonly providerName: string;
  critique(args: {
    rawRequest: string;
    payload: Pick<
      ReviewPayload,
      'confirmedItems' | 'unclearItems' | 'missingItems' | 'vagueFlags'
    >;
    industryPreset?: IndustryPreset | null;
  }): Promise<AdversarialFinding[]>;
}

const HEDGE_OR_TBD_REGEX =
  /\b(tbd|to be decided|to be determined|figure (?:it|the rest) out|later|maybe|ideally|probably|we(?:'|’)ll see|ballpark|roughly|around)\b/i;

const COMPLIANCE_CONSTRAINT_REGEX =
  /\b(hipaa|gdpr|soc\s?2|pci[\s-]?dss|wcag|pii|phi|encrypt(?:ion|ed)|sso|saml|audit log)\b/gi;

const INTEGRATION_REGEX =
  /\b(ehr|emr|stripe|salesforce|hubspot|webhook|zapier|slack api|rest api|graphql|sync(?:ing)?)\b/gi;

const MINIMIZER_ASSUMPTION_REGEX =
  /\b(just|simply|easy|minor|quick tweak|basic|out of the box|drop[\s-]?in)\b/gi;

function findOverlappingVague(
  item: ExtractedItem,
  vagueFlags: readonly VagueFlag[],
): VagueFlag[] {
  if (item.startOffset === null || item.endOffset === null) return [];
  return vagueFlags.filter(
    (flag) =>
      flag.startOffset >= item.startOffset! && flag.endOffset <= item.endOffset!,
  );
}

/**
 * Deterministic adversarial critic pass (zero network/API required).
 * Hunts for:
 * - Disagreements with Pass 1 (e.g. Confirmed items containing vague terms or TBD hedges)
 * - Missed constraints (compliance, security, external integrations, budget TBD)
 * - Hidden assumptions (scope-minimizing language, unaddressed industry checklist gaps)
 */
export function runDeterministicAdversarialCritic(args: {
  rawRequest: string;
  payload: Pick<
    ReviewPayload,
    'confirmedItems' | 'unclearItems' | 'missingItems' | 'vagueFlags'
  >;
  industryPreset?: IndustryPreset | null;
}): AdversarialFinding[] {
  const { rawRequest, payload, industryPreset } = args;
  const findings: AdversarialFinding[] = [];
  const seen = new Set<string>();
  let nextIdx = 1;

  const pushUnique = (
    entry: Omit<AdversarialFinding, 'id'>,
    dedupeKey: string,
  ) => {
    if (seen.has(dedupeKey)) return;
    seen.add(dedupeKey);
    findings.push({
      id: `adv-${nextIdx++}`,
      ...entry,
    });
  };

  // 1. Disagreements with Pass 1: Confirmed items that contain vague terms or TBD hedges.
  for (const item of payload.confirmedItems) {
    const overlapping = findOverlappingVague(item, payload.vagueFlags);
    if (overlapping.length > 0) {
      const terms = Array.from(new Set(overlapping.map((f) => f.term))).join(', ');
      pushUnique(
        {
          kind: 'pass1_disagreement',
          severity: 'high',
          title: `Pass 1 marked "${item.label}" Confirmed despite vague term(s): ${terms}`,
          detail: `Critic disagrees with Pass 1 confidence: the quote contains subjective/unbounded wording (${terms}) and should be clarified before sign-off.`,
          evidenceQuote: item.quote,
          startOffset: item.startOffset,
          endOffset: item.endOffset,
          relatedItemId: item.id,
          recommendation: `Downgrade "${item.label}" to Unclear until measurable acceptance criteria replace ${terms}.`,
        },
        `disagree-vague:${item.id}`,
      );
    }

    const hedge = HEDGE_OR_TBD_REGEX.exec(item.quote);
    if (hedge) {
      pushUnique(
        {
          kind: 'pass1_disagreement',
          severity: 'high',
          title: `Pass 1 marked "${item.label}" Confirmed despite hedge "${hedge[0]}"`,
          detail: `The evidence quote uses tentative wording ("${hedge[0]}"), so Pass 1 may have over-classified it as finalized scope.`,
          evidenceQuote: item.quote,
          startOffset: item.startOffset,
          endOffset: item.endOffset,
          relatedItemId: item.id,
          recommendation: `Confirm the binding value behind "${hedge[0]}" with the client before freezing scope.`,
        },
        `disagree-hedge:${item.id}`,
      );
    }
  }

  // 2. Missed constraints: compliance/security/integration mentions not captured as Confirmed constraints.
  const capturedConstraintText = [
    ...payload.confirmedItems,
    ...payload.unclearItems,
  ]
    .filter((i) => i.category === 'constraint')
    .map((i) => i.quote.toLowerCase())
    .join(' ');

  let match: RegExpExecArray | null;
  const complianceRx = new RegExp(
    COMPLIANCE_CONSTRAINT_REGEX.source,
    COMPLIANCE_CONSTRAINT_REGEX.flags,
  );
  while ((match = complianceRx.exec(rawRequest)) !== null) {
    const token = match[0];
    if (!capturedConstraintText.includes(token.toLowerCase())) {
      pushUnique(
        {
          kind: 'missed_constraint',
          severity: 'high',
          title: `Missed compliance/security constraint: "${token}"`,
          detail: `Source text references "${token}", but Pass 1 did not capture it as an explicit verified constraint item.`,
          evidenceQuote: token,
          startOffset: match.index,
          endOffset: match.index + token.length,
          relatedItemId: null,
          recommendation: `Document concrete ${token} requirements, audit ownership, and sign-off criteria.`,
        },
        `missed-compliance:${token.toLowerCase()}`,
      );
    }
  }

  const integrationRx = new RegExp(
    INTEGRATION_REGEX.source,
    INTEGRATION_REGEX.flags,
  );
  while ((match = integrationRx.exec(rawRequest)) !== null) {
    const token = match[0];
    const covered = payload.confirmedItems.some(
      (i) =>
        i.quote.toLowerCase().includes(token.toLowerCase()) &&
        /\b(api|contract|credentials?|schema|spec)\b/i.test(i.quote),
    );
    if (!covered) {
      pushUnique(
        {
          kind: 'missed_constraint',
          severity: 'medium',
          title: `External integration risk: "${token}" lacks API/contract constraint`,
          detail: `Integration target "${token}" is mentioned without specifying API version, credentials owner, rate limits, or sandbox availability.`,
          evidenceQuote: token,
          startOffset: match.index,
          endOffset: match.index + token.length,
          relatedItemId: null,
          recommendation: `Request API docs, sandbox credentials, and error/retry expectations for ${token}.`,
        },
        `missed-integration:${token.toLowerCase()}`,
      );
    }
  }

  const budgetTbdMatch = /\bbudget\s*(?:is\s*)?(?:tbd|to be decided|open|flexible|unknown)\b/i.exec(
    rawRequest,
  );
  if (budgetTbdMatch) {
    pushUnique(
      {
        kind: 'missed_constraint',
        severity: 'high',
        title: `Unbounded budget constraint: "${budgetTbdMatch[0]}"`,
        detail: `No numeric cap or rate envelope exists — scope creep and billing disputes are high-risk until a budget band is confirmed.`,
        evidenceQuote: budgetTbdMatch[0],
        startOffset: budgetTbdMatch.index,
        endOffset: budgetTbdMatch.index + budgetTbdMatch[0].length,
        relatedItemId: null,
        recommendation: 'Ask for an approved budget range or hard cap before committing timeline.',
      },
      'missed-budget-tbd',
    );
  }

  // 3. Hidden assumptions: scope-minimizing language and unresolved industry checklist items.
  const minRx = new RegExp(
    MINIMIZER_ASSUMPTION_REGEX.source,
    MINIMIZER_ASSUMPTION_REGEX.flags,
  );
  let minimizerCount = 0;
  while ((match = minRx.exec(rawRequest)) !== null && minimizerCount < 2) {
    const token = match[0];
    minimizerCount += 1;
    pushUnique(
      {
        kind: 'hidden_assumption',
        severity: 'medium',
        title: `Hidden complexity behind "${token}"`,
        detail: `Scope-minimizing wording ("${token}") often hides edge cases, permissions, error states, or migration work not budgeted in Pass 1.`,
        evidenceQuote: token,
        startOffset: match.index,
        endOffset: match.index + token.length,
        relatedItemId: null,
        recommendation: `Enumerate explicit in-scope and out-of-scope items around "${token}".`,
      },
      `assumption-minimizer:${token.toLowerCase()}:${match.index}`,
    );
  }

  if (industryPreset) {
    const checklist = evaluateIndustryChecklist(rawRequest, industryPreset);
    for (const item of checklist.items) {
      if (item.resolved) continue;
      pushUnique(
        {
          kind: 'hidden_assumption',
          severity: item.priority === 'high' ? 'high' : 'medium',
          title: `Industry assumption gap (${industryPreset}): ${item.label}`,
          detail: item.rationale,
          evidenceQuote: null,
          startOffset: null,
          endOffset: null,
          relatedItemId: null,
          recommendation: item.questionIfMissing,
        },
        `assumption-industry:${industryPreset}:${item.key}`,
      );
    }
  }

  return findings;
}

function summarizeAdversarialFindings(
  mode: AdversarialCheckReport['mode'],
  provider: string,
  findings: AdversarialFinding[],
): AdversarialCheckReport {
  const disagreementCount = findings.filter(
    (f) => f.kind === 'pass1_disagreement',
  ).length;
  const missedConstraintCount = findings.filter(
    (f) => f.kind === 'missed_constraint',
  ).length;
  const hiddenAssumptionCount = findings.filter(
    (f) => f.kind === 'hidden_assumption',
  ).length;

  return AdversarialCheckReportSchema.parse({
    mode,
    provider,
    passedWithoutDisagreements: findings.length === 0,
    disagreementCount,
    missedConstraintCount,
    hiddenAssumptionCount,
    findings,
  });
}

/**
 * Runs the secondary adversarial self-check pass. Uses `criticProvider` when
 * supplied and automatically falls back to deterministic critic rules if absent
 * or if the critic provider throws.
 */
export async function runAdversarialSelfCheck(args: {
  rawRequest: string;
  payload: Pick<
    ReviewPayload,
    'confirmedItems' | 'unclearItems' | 'missingItems' | 'vagueFlags'
  >;
  industryPreset?: IndustryPreset | null;
  criticProvider?: AdversarialCriticProvider;
}): Promise<AdversarialCheckReport> {
  if (args.criticProvider) {
    try {
      const criticFindings = await args.criticProvider.critique({
        rawRequest: args.rawRequest,
        payload: args.payload,
        industryPreset: args.industryPreset,
      });
      return summarizeAdversarialFindings(
        'critic_provider',
        args.criticProvider.providerName,
        criticFindings,
      );
    } catch {
      // Fall back to deterministic critic rules.
    }
  }

  const fallbackFindings = runDeterministicAdversarialCritic({
    rawRequest: args.rawRequest,
    payload: args.payload,
    industryPreset: args.industryPreset,
  });
  return summarizeAdversarialFindings(
    'deterministic_rule_fallback',
    'briefready-critic-local',
    fallbackFindings,
  );
}
