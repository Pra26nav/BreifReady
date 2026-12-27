import { describe, expect, it } from 'vitest';
import {
  MISSING_DECISION_KEYS,
  ROLE_PRESETS,
  ReviewPayloadSchema,
  TO_BE_CONFIRMED,
  applyAntiHallucinationGuard,
  extractBriefReview,
  formatReviewAsMarkdown,
  type ExtractorProvider,
} from '../src/index.js';

describe('applyAntiHallucinationGuard', () => {
  const rawRequest = 'We need a login page and CSV export by May 15. Budget $10,000.';

  it('passes exact verified quotes untouched', () => {
    const start = rawRequest.indexOf('login page');
    const end = start + 'login page'.length;

    const result = applyAntiHallucinationGuard(rawRequest, [
      {
        id: 'cand-1',
        category: 'feature',
        status: 'Confirmed',
        label: 'Login',
        quote: 'login page',
        startOffset: start,
        endOffset: end,
        rationale: 'Exact match.',
      },
    ]);

    expect(result.confirmedItems).toHaveLength(1);
    expect(result.unclearItems).toHaveLength(0);
    expect(result.guardReport.droppedCount).toBe(0);
    expect(result.guardReport.downgradedCount).toBe(0);
  });

  it('drops fabricated quotes that do not exist in rawRequest', () => {
    const result = applyAntiHallucinationGuard(rawRequest, [
      {
        id: 'halluc-1',
        category: 'constraint',
        status: 'Confirmed',
        label: 'Fake budget',
        quote: 'Budget is $999,000',
        startOffset: 0,
        endOffset: 18,
        rationale: 'Hallucinated by model.',
      },
    ]);

    expect(result.confirmedItems).toHaveLength(0);
    expect(result.unclearItems).toHaveLength(0);
    expect(result.guardReport.droppedCount).toBe(1);
    expect(result.guardReport.events[0]?.action).toBe('dropped');
  });

  it('downgrades verbatim quotes with shifted offsets to Unclear and repairs exact span', () => {
    const quote = 'CSV export';
    const realStart = rawRequest.indexOf(quote);
    const result = applyAntiHallucinationGuard(rawRequest, [
      {
        id: 'drift-1',
        category: 'feature',
        status: 'Confirmed',
        label: 'Export',
        quote,
        startOffset: 0,
        endOffset: quote.length,
        rationale: 'Shifted span from LLM.',
      },
    ]);

    expect(result.confirmedItems).toHaveLength(0);
    expect(result.unclearItems).toHaveLength(1);
    expect(result.unclearItems[0]?.status).toBe('Unclear');
    expect(result.unclearItems[0]?.startOffset).toBe(realStart);
    expect(result.unclearItems[0]?.endOffset).toBe(realStart + quote.length);
    expect(result.guardReport.downgradedCount).toBe(1);
    expect(result.guardReport.events[0]?.action).toBe('downgraded_to_unclear');
  });

  it('drops span-mismatched quotes when onSpanMismatch is "drop"', () => {
    const quote = 'CSV export';
    const result = applyAntiHallucinationGuard(
      rawRequest,
      [
        {
          id: 'drift-2',
          category: 'feature',
          status: 'Confirmed',
          label: 'Export',
          quote,
          startOffset: 0,
          endOffset: quote.length,
          rationale: 'Shifted span.',
        },
      ],
      { onSpanMismatch: 'drop' },
    );

    expect(result.confirmedItems).toHaveLength(0);
    expect(result.unclearItems).toHaveLength(0);
    expect(result.guardReport.droppedCount).toBe(1);
  });
});

describe('extractBriefReview', () => {
  it('uses deterministic fallback extractor when no LLM API key/provider is given', async () => {
    const rawRequest = ROLE_PRESETS.web_app.sampleInput;
    const payload = await extractBriefReview({ rawRequest });

    expect(() => ReviewPayloadSchema.parse(payload)).not.toThrow();
    expect(payload.preset).toBe('web_app');
    expect(payload.presetExplicit).toBe(false);
    expect(payload.modelUsage.mode).toBe('deterministic_fallback');
    expect(payload.modelUsage.usedFallback).toBe(true);
    expect(payload.modelUsage.provider).toBe('briefready-local');
    expect(payload.modelUsage.model).toBe('deterministic-rules-v1');
    expect(payload.modelUsage.totalTokens).toBe(0);
    expect(payload.modelUsage.estimatedCostUsd).toBe(0);
    expect(payload.modelUsage.latencyMs).toBeGreaterThanOrEqual(0);

    // Every emitted non-missing quote exists verbatim in rawRequest.
    expect(payload.verification.allValid).toBe(true);
    expect(payload.confirmedItems.every((i) => i.status === 'Confirmed')).toBe(true);
    expect(payload.unclearItems.every((i) => i.status === 'Unclear')).toBe(true);
    expect(payload.missingItems.every((i) => i.status === 'Missing')).toBe(true);
  });

  it('emits all 5 canonical missing decisions and prioritized client questions for sparse input', async () => {
    const rawRequest = 'Please make something modern and clean ASAP.';
    const payload = await extractBriefReview({
      rawRequest,
      preset: 'landing_page',
    });

    expect(payload.presetExplicit).toBe(true);
    expect(payload.missingDecisions).toEqual([...MISSING_DECISION_KEYS]);

    for (const key of MISSING_DECISION_KEYS) {
      expect(
        payload.missingItems.some((item) => item.id === `missing-decision-${key}`),
      ).toBe(true);
      expect(
        payload.prioritizedQuestions.some((q) => q.missingDecisionKey === key),
      ).toBe(true);
    }

    // Prioritized questions are ranked 1..N with high before medium before low.
    expect(payload.prioritizedQuestions.map((q) => q.rank)).toEqual(
      payload.prioritizedQuestions.map((_, i) => i + 1),
    );
    const firstMedium = payload.prioritizedQuestions.findIndex(
      (q) => q.priority === 'medium',
    );
    const lastHigh = payload.prioritizedQuestions
      .map((q) => q.priority)
      .lastIndexOf('high');
    if (firstMedium !== -1 && lastHigh !== -1) {
      expect(lastHigh).toBeLessThan(firstMedium);
    }

    expect(payload.briefDraft.projectTitle).toBe(TO_BE_CONFIRMED);
    expect(formatReviewAsMarkdown(payload)).toContain('Prioritized Client Questions');
  });

  it('guards live LLM provider outputs against hallucinated quotes and records model usage', async () => {
    const rawRequest = 'Project: Portal\nWe need a dashboard by June 15.';
    const fakeLlmProvider: ExtractorProvider = {
      providerName: 'mock-llm',
      modelName: 'mock-gpt-test',
      async extract() {
        const dashStart = rawRequest.indexOf('dashboard');
        return {
          provider: 'mock-llm',
          model: 'mock-gpt-test',
          projectTitle: 'Portal',
          summary: 'A completely invented summary not in the input.',
          items: [
            {
              id: 'llm-ok',
              category: 'deliverable',
              status: 'Confirmed',
              label: 'Dashboard',
              quote: 'dashboard',
              startOffset: dashStart,
              endOffset: dashStart + 'dashboard'.length,
              rationale: 'Verbatim quote.',
            },
            {
              id: 'llm-drift',
              category: 'date',
              status: 'Confirmed',
              label: 'Deadline',
              quote: 'by June 15',
              startOffset: 0,
              endOffset: 10,
              rationale: 'Span offset drifted.',
            },
            {
              id: 'llm-halluc',
              category: 'constraint',
              status: 'Confirmed',
              label: 'Invented budget',
              quote: 'Budget is $250,000',
              startOffset: 5,
              endOffset: 23,
              rationale: 'Fabricated.',
            },
          ],
          promptTokens: 120,
          completionTokens: 85,
          totalTokens: 205,
          estimatedCostUsd: 0.0012,
        };
      },
    };

    const payload = await extractBriefReview(
      { rawRequest, preset: 'web_app' },
      { provider: fakeLlmProvider },
    );

    expect(payload.modelUsage.mode).toBe('llm');
    expect(payload.modelUsage.usedFallback).toBe(false);
    expect(payload.modelUsage.provider).toBe('mock-llm');
    expect(payload.modelUsage.model).toBe('mock-gpt-test');
    expect(payload.modelUsage.totalTokens).toBe(205);

    expect(payload.confirmedItems.map((i) => i.id)).toEqual(['llm-ok']);
    expect(payload.unclearItems.map((i) => i.id)).toEqual(['llm-drift']);
    expect(payload.guardReport.droppedCount).toBe(1);
    expect(payload.guardReport.downgradedCount).toBe(1);
    expect(payload.briefDraft.projectTitle).toBe('Portal');
    // Hallucinated summary must be rejected to "To be confirmed".
    expect(payload.briefDraft.summary).toBe(TO_BE_CONFIRMED);
    expect(payload.verification.allValid).toBe(true);
  });

  it('automatically falls back to deterministic extractor when primary provider throws', async () => {
    const failingProvider: ExtractorProvider = {
      providerName: 'broken-llm',
      modelName: 'broken-model',
      async extract() {
        throw new Error('API quota exceeded');
      },
    };

    const payload = await extractBriefReview(
      { rawRequest: ROLE_PRESETS.design_sprint.sampleInput },
      { provider: failingProvider },
    );

    expect(payload.modelUsage.mode).toBe('llm_with_fallback');
    expect(payload.modelUsage.usedFallback).toBe(true);
    expect(payload.modelUsage.provider).toBe('briefready-local');
    expect(payload.modelUsage.fallbackReason).toContain('API quota exceeded');
    expect(payload.verification.allValid).toBe(true);
  });
});
