import { describe, expect, it } from 'vitest';
import {
  ROLE_PRESETS,
  computeBriefScores,
  extractBriefReview,
  mergeClientReply,
  scoreExtractedItem,
} from '../src/index.js';

describe('confidence & ambiguity scoring', () => {
  it('scores concrete Confirmed items higher than vague Unclear and Missing items', async () => {
    const raw =
      'Project: Portal\nBudget is $18,000 and deadline is 2027-02-26.\nNeed a modern dashboard ASAP.';
    const payload = await extractBriefReview({ rawRequest: raw, preset: 'web_app' });
    const allItems = [
      ...payload.confirmedItems,
      ...payload.unclearItems,
      ...payload.missingItems,
    ];
    const scores = computeBriefScores(allItems, payload.vagueFlags, raw);

    const budgetItem = payload.confirmedItems.find((i) => i.quote.includes('$18,000'));
    const unclearItem = payload.unclearItems.find((i) => i.quote.includes('modern'));
    const missingItem = payload.missingItems[0];

    expect(budgetItem).toBeDefined();
    expect(unclearItem).toBeDefined();
    expect(missingItem).toBeDefined();

    const budgetScore = scoreExtractedItem(budgetItem!, payload.vagueFlags, raw);
    const unclearScore = scoreExtractedItem(unclearItem!, payload.vagueFlags, raw);
    const missingScore = scoreExtractedItem(missingItem!, payload.vagueFlags, raw);

    expect(budgetScore.level).toBe('high');
    expect(budgetScore.confidence).toBeGreaterThan(unclearScore.confidence);
    expect(budgetScore.ambiguity).toBeLessThan(unclearScore.ambiguity);
    expect(missingScore.confidence).toBe(0);
    expect(missingScore.ambiguity).toBe(100);
    expect(missingScore.level).toBe('ungrounded');
    expect(scores.overallConfidence).toBeGreaterThan(0);
    expect(scores.overallAmbiguity).toBeGreaterThanOrEqual(0);
  });
});

describe('mergeClientReply', () => {
  it('flips Missing and Unclear items to Confirmed with verified reply spans and preserves prior offsets', async () => {
    const raw = 'Need a modern site ASAP.';
    const initial = await extractBriefReview({
      rawRequest: raw,
      preset: 'landing_page',
    });

    expect(initial.missingDecisions).toContain('deadline');
    expect(initial.missingDecisions).toContain('content_owner');
    expect(initial.missingDecisions).toContain('definition_of_done');

    const reply = `Hard deadline is 2027-03-20.
Pages: Home, Pricing, and FAQ pages.
Content owner: Maya Patel will provide final copy and brand assets.
Definition of done: WCAG AA audit complete, staging sign-off, and handoff docs delivered.`;

    const merged = mergeClientReply({
      currentPayload: initial,
      currentSourceText: raw,
      replyText: reply,
      replyNumber: 1,
      preset: 'landing_page',
    });

    expect(merged.payload.verification.allValid).toBe(true);
    expect(merged.resolvedItems.length).toBeGreaterThan(0);
    expect(merged.resolvedDecisionKeys).toContain('deadline');
    expect(merged.resolvedDecisionKeys).toContain('pages');
    expect(merged.resolvedDecisionKeys).toContain('content_owner');
    expect(merged.resolvedDecisionKeys).toContain('definition_of_done');

    // Original source prefix is untouched so original offsets stay exact.
    expect(merged.combinedSourceText.startsWith(raw)).toBe(true);
    for (const item of merged.payload.confirmedItems) {
      expect(
        merged.combinedSourceText.slice(item.startOffset!, item.endOffset!),
      ).toBe(item.quote);
    }

    expect(merged.auditEntry.source).toBe('client_reply');
    expect(merged.auditEntry.flippedToConfirmedCount).toBe(
      merged.resolvedItems.length,
    );
    expect(merged.auditEntry.label).toBe('Client Reply #1');
  });

  it('keeps items addressed with vague language as Unclear rather than Confirmed', async () => {
    const raw = 'Need a prototype.';
    const initial = await extractBriefReview({
      rawRequest: raw,
      preset: 'design_sprint',
    });

    const merged = mergeClientReply({
      currentPayload: initial,
      currentSourceText: raw,
      replyText: 'We need the login feature simple and ASAP.',
      replyNumber: 1,
      preset: 'design_sprint',
    });

    expect(merged.newVagueFlags.length).toBeGreaterThanOrEqual(2);
    expect(merged.auditEntry.newVagueFlagsCount).toBeGreaterThanOrEqual(2);
    expect(merged.payload.verification.allValid).toBe(true);
  });
});

describe('role preset decision priorities', () => {
  it('re-prioritizes missing decisions cleanly when switching presets', async () => {
    const sparse = 'Can you help with our new product idea?';

    const webApp = await extractBriefReview({
      rawRequest: sparse,
      preset: 'web_app',
    });
    const landingPage = await extractBriefReview({
      rawRequest: sparse,
      preset: 'landing_page',
    });
    const designSprint = await extractBriefReview({
      rawRequest: sparse,
      preset: 'design_sprint',
    });

    const webOrder = webApp.prioritizedQuestions
      .filter((q) => q.source === 'missing_decision')
      .map((q) => q.missingDecisionKey);
    const lpOrder = landingPage.prioritizedQuestions
      .filter((q) => q.source === 'missing_decision')
      .map((q) => q.missingDecisionKey);
    const dsOrder = designSprint.prioritizedQuestions
      .filter((q) => q.source === 'missing_decision')
      .map((q) => q.missingDecisionKey);

    expect(webOrder[0]).toBe('features');
    expect(lpOrder[0]).toBe('pages');
    expect(dsOrder[0]).toBe('deadline');

    // Design sprint treats definition_of_done as high and features as low.
    const dsDoD = designSprint.prioritizedQuestions.find(
      (q) => q.missingDecisionKey === 'definition_of_done',
    );
    const dsFeatures = designSprint.prioritizedQuestions.find(
      (q) => q.missingDecisionKey === 'features',
    );
    expect(dsDoD?.priority).toBe('high');
    expect(dsFeatures?.priority).toBe('low');

    expect(ROLE_PRESETS.landing_page.decisionPriority.content_owner).toBe('high');
  });
});
