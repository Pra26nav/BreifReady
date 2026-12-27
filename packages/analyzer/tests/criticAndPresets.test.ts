import { describe, expect, it } from 'vitest';
import {
  INDUSTRY_PRESET_IDS,
  INDUSTRY_PRESET_LIST,
  applyIndustryPresetToQuestions,
  computeBriefReadiness,
  evaluateIndustryChecklist,
  extractBriefReview,
  runAdversarialSelfCheck,
  type AdversarialCriticProvider,
} from '../src/index.js';

describe('Industry Presets (web_dev, mobile_app, data_pipeline)', () => {
  it('ships all 3 industry presets with tailored required-decisions checklists', () => {
    expect(INDUSTRY_PRESET_LIST.map((p) => p.id)).toEqual([
      'web_dev',
      'mobile_app',
      'data_pipeline',
    ]);
    for (const id of INDUSTRY_PRESET_IDS) {
      const checklist = evaluateIndustryChecklist('Need a simple build.', id);
      expect(checklist.totalCount).toBeGreaterThanOrEqual(5);
      expect(checklist.missingCount).toBeGreaterThan(0);
    }
  });

  it('updates readiness scoring, ambiguity multiplier, and missing-question ordering per industry preset', async () => {
    const raw =
      'Build a mobile app for iOS and Android with push notifications and offline sync. Budget TBD.';
    const payload = await extractBriefReview({
      rawRequest: raw,
      preset: 'web_app',
    });

    const baseReadiness = computeBriefReadiness(payload, { rawText: raw });
    const mobileReadiness = computeBriefReadiness(payload, {
      rawText: raw,
      industryPreset: 'mobile_app',
    });
    const pipelineReadiness = computeBriefReadiness(payload, {
      rawText: raw,
      industryPreset: 'data_pipeline',
    });

    expect(mobileReadiness.industryChecklist?.resolvedCount).toBeGreaterThan(0);
    expect(mobileReadiness.costOfAmbiguity.multiplier).toBe(1.45);
    expect(pipelineReadiness.costOfAmbiguity.multiplier).toBe(1.6);
    expect(mobileReadiness.breakdown.totalDecisionsCount).toBeGreaterThan(
      baseReadiness.breakdown.totalDecisionsCount,
    );

    const orderedPipelineQuestions = applyIndustryPresetToQuestions(
      payload.prioritizedQuestions,
      raw,
      'data_pipeline',
    );
    expect(
      orderedPipelineQuestions.some((q) =>
        q.id.startsWith('q-ind-data_pipeline-'),
      ),
    ).toBe(true);
    expect(orderedPipelineQuestions.map((q) => q.rank)).toEqual(
      orderedPipelineQuestions.map((_, i) => i + 1),
    );
  });
});

describe('Adversarial self-check pass', () => {
  it('hunts for Pass 1 disagreements, missed constraints, and hidden assumptions', async () => {
    const raw =
      'Build a HIPAA patient portal with EHR sync. Just a basic MVP, budget TBD, ASAP.';
    const basePayload = await extractBriefReview({
      rawRequest: raw,
      preset: 'web_app',
    });

    // Inject a synthetic Confirmed item with a vague term + TBD hedge so the critic catches Pass 1 disagreement.
    const augmented = {
      ...basePayload,
      confirmedItems: [
        ...basePayload.confirmedItems,
        {
          id: 'pass1-overconfident',
          category: 'constraint' as const,
          status: 'Confirmed' as const,
          label: 'Budget line',
          quote: 'budget TBD, ASAP',
          startOffset: raw.indexOf('budget TBD, ASAP'),
          endOffset: raw.indexOf('budget TBD, ASAP') + 'budget TBD, ASAP'.length,
          rationale: 'Overconfidently marked Confirmed by Pass 1.',
        },
      ],
    };

    const report = await runAdversarialSelfCheck({
      rawRequest: raw,
      payload: augmented,
      industryPreset: 'mobile_app',
    });

    expect(report.mode).toBe('deterministic_rule_fallback');
    expect(report.passedWithoutDisagreements).toBe(false);
    expect(report.disagreementCount).toBeGreaterThan(0);
    expect(report.missedConstraintCount).toBeGreaterThan(0);
    expect(report.hiddenAssumptionCount).toBeGreaterThan(0);
    expect(report.findings.some((f) => f.kind === 'pass1_disagreement')).toBe(true);
    expect(report.findings.some((f) => f.kind === 'missed_constraint')).toBe(true);
    expect(report.findings.some((f) => f.kind === 'hidden_assumption')).toBe(true);
  });

  it('falls back to deterministic critic rules when criticProvider throws', async () => {
    const raw = 'Need a HIPAA portal, budget TBD.';
    const payload = await extractBriefReview({ rawRequest: raw });
    const failingCritic: AdversarialCriticProvider = {
      providerName: 'broken-critic',
      async critique() {
        throw new Error('Critic timeout');
      },
    };

    const report = await runAdversarialSelfCheck({
      rawRequest: raw,
      payload,
      criticProvider: failingCritic,
    });

    expect(report.mode).toBe('deterministic_rule_fallback');
    expect(report.provider).toBe('briefready-critic-local');
    expect(report.missedConstraintCount).toBeGreaterThan(0);
  });
});
