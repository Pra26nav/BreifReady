import { describe, expect, it } from 'vitest';
import {
  MISSING_DECISION_KEYS,
  TO_BE_CONFIRMED,
  applyAntiHallucinationGuard,
  extractBriefReview,
  formatReviewAsMarkdown,
  mergeClientReply,
  runVagueLexiconPass,
  type ExtractorProvider,
} from '../src/index.js';

describe('span-citation accuracy', () => {
  it('maintains exact UTF-16 offsets across CRLF, em-dashes, currency, and emoji', async () => {
    const raw =
      'Project: Launch 🚀 — Phase 1\r\nWe need a modern dashboard by 2027-05-01.\r\nBudget is ₹50,000 and must stay clean & user-friendly.';
    const payload = await extractBriefReview({ rawRequest: raw, preset: 'web_app' });

    expect(payload.verification.allValid).toBe(true);
    expect(payload.verification.failures).toEqual([]);

    for (const flag of payload.vagueFlags) {
      expect(raw.slice(flag.startOffset, flag.endOffset)).toBe(flag.quote);
    }

    for (const item of [...payload.confirmedItems, ...payload.unclearItems]) {
      expect(item.startOffset).not.toBeNull();
      expect(item.endOffset).not.toBeNull();
      expect(raw.slice(item.startOffset!, item.endOffset!)).toBe(item.quote);
    }
  });

  it('drops ambiguous drifted quotes when the same text occurs multiple times', () => {
    const raw = 'Need login for admins. Also need login for customers.';
    const result = applyAntiHallucinationGuard(raw, [
      {
        id: 'ambig-1',
        category: 'feature',
        status: 'Confirmed',
        label: 'Login',
        quote: 'login',
        startOffset: 0,
        endOffset: 5,
        rationale: 'Wrong offset and occurs twice verbatim.',
      },
    ]);

    expect(result.confirmedItems).toHaveLength(0);
    expect(result.unclearItems).toHaveLength(0);
    expect(result.guardReport.droppedCount).toBe(1);
    expect(result.guardReport.events[0]?.action).toBe('dropped');
  });
});

describe('anti-hallucination downgrades & To be confirmed defaults', () => {
  it('never leaks hallucinated title, summary, or quotes into payload or Markdown export', async () => {
    const raw = 'Need help with a portal ASAP.';
    const hallucinatingProvider: ExtractorProvider = {
      providerName: 'test-hallucinator',
      modelName: 'fake-model-1',
      async extract() {
        const portalStart = raw.indexOf('portal');
        return {
          provider: 'test-hallucinator',
          model: 'fake-model-1',
          projectTitle: 'Apollo Enterprise Suite',
          summary: 'A fabricated multi-region SaaS rollout for 50k users.',
          items: [
            {
              id: 'fabricated-budget',
              category: 'constraint',
              status: 'Confirmed',
              label: 'Budget',
              quote: 'Approved budget is $500,000',
              startOffset: 0,
              endOffset: 27,
              rationale: 'Invented constraint.',
            },
            {
              id: 'drifted-portal',
              category: 'deliverable',
              status: 'Confirmed',
              label: 'Portal',
              quote: 'portal',
              startOffset: 0,
              endOffset: 6,
              rationale: 'Shifted span offset.',
            },
            {
              id: 'exact-portal',
              category: 'deliverable',
              status: 'Confirmed',
              label: 'Portal exact',
              quote: 'portal',
              startOffset: portalStart,
              endOffset: portalStart + 'portal'.length,
              rationale: 'Exact span.',
            },
          ],
          promptTokens: 50,
          completionTokens: 40,
          totalTokens: 90,
          estimatedCostUsd: 0.0005,
        };
      },
    };

    const payload = await extractBriefReview(
      { rawRequest: raw, preset: 'web_app' },
      { provider: hallucinatingProvider },
    );

    expect(payload.briefDraft.projectTitle).toBe(TO_BE_CONFIRMED);
    expect(payload.briefDraft.summary).toBe(TO_BE_CONFIRMED);
    expect(payload.guardReport.droppedCount).toBe(1);
    expect(payload.guardReport.downgradedCount).toBe(1);
    expect(payload.confirmedItems.map((i) => i.id)).toEqual(['exact-portal']);
    expect(payload.unclearItems.map((i) => i.id)).toEqual(['drifted-portal']);
    expect(payload.verification.allValid).toBe(true);

    const md = formatReviewAsMarkdown(payload);
    expect(md).toContain('# To be confirmed');
    expect(md).not.toContain('Apollo Enterprise Suite');
    expect(md).not.toContain('$500,000');
    expect(md).not.toContain('50k users');
  });
});

describe('vague-term detection', () => {
  it('flags all six baseline vague terms with zero false positives and exact casing', () => {
    const raw =
      'Make it Modern, SIMPLE, clean, Scalable, User-Friendly, and user friendly asap!';
    const flags = runVagueLexiconPass(raw);
    expect(flags.map((f) => [f.term, f.quote])).toEqual([
      ['modern', 'Modern'],
      ['simple', 'SIMPLE'],
      ['clean', 'clean'],
      ['scalable', 'Scalable'],
      ['user-friendly', 'User-Friendly'],
      ['user-friendly', 'user friendly'],
      ['ASAP', 'asap'],
    ]);
    for (const f of flags) {
      expect(raw.slice(f.startOffset, f.endOffset)).toBe(f.quote);
    }

    expect(runVagueLexiconPass('modernization simplicity cleaner scalability')).toEqual([]);
  });
});

describe('multi-turn client-reply re-ingestion merge behavior', () => {
  it('preserves prior span offsets across Reply #1 and Reply #2 while flipping resolved items', async () => {
    const raw =
      'Project: Launch Page\nWe need a hero section with a waitlist form and a pricing section. Budget is $4,500.';
    const initial = await extractBriefReview({
      rawRequest: raw,
      preset: 'landing_page',
    });

    expect(initial.missingDecisions).toContain('deadline');
    expect(initial.missingDecisions).toContain('content_owner');
    expect(initial.missingDecisions).toContain('definition_of_done');

    const originalConfirmed = initial.confirmedItems.map((i) => ({
      id: i.id,
      quote: i.quote,
      startOffset: i.startOffset,
      endOffset: i.endOffset,
    }));

    // Reply #1 introduces a concrete deadline and a new vague term.
    const reply1 =
      'Launch deadline is 2027-06-10. Keep the footer simple too.';
    const step1 = mergeClientReply({
      currentPayload: initial,
      currentSourceText: raw,
      replyText: reply1,
      replyNumber: 1,
      preset: 'landing_page',
    });

    expect(step1.payload.verification.allValid).toBe(true);
    expect(step1.newVagueFlags.map((f) => f.term)).toEqual(['simple']);

    // Every original confirmed item still matches its exact original offset!
    for (const orig of originalConfirmed) {
      expect(
        step1.combinedSourceText.slice(orig.startOffset!, orig.endOffset!),
      ).toBe(orig.quote);
    }

    // Reply #2 resolves content_owner and definition_of_done concretely.
    const reply2 =
      'Content owner: Priya Nair will deliver final copy and brand assets.\nDefinition of done: WCAG AA audit complete, staging sign-off, and handoff docs delivered.';
    const step2 = mergeClientReply({
      currentPayload: step1.payload,
      currentSourceText: step1.combinedSourceText,
      replyText: reply2,
      replyNumber: 2,
      preset: 'landing_page',
    });

    expect(step2.payload.verification.allValid).toBe(true);
    expect(step2.combinedSourceText.startsWith(step1.combinedSourceText)).toBe(true);
    expect(step2.newVagueFlags).toEqual([]);
    expect(step2.resolvedDecisionKeys).toContain('content_owner');
    expect(step2.resolvedDecisionKeys).toContain('definition_of_done');
    expect(step2.auditEntry.label).toBe('Client Reply #2');

    for (const item of [
      ...step2.payload.confirmedItems,
      ...step2.payload.unclearItems,
    ]) {
      expect(
        step2.combinedSourceText.slice(item.startOffset!, item.endOffset!),
      ).toBe(item.quote);
    }

    // No unknown missingDecision keys may ever appear.
    for (const key of step2.payload.missingDecisions) {
      expect(MISSING_DECISION_KEYS).toContain(key);
    }
  });
});
