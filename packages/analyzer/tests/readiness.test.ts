import { describe, expect, it } from 'vitest';
import {
  calculateCostOfAmbiguity,
  computeBriefReadiness,
  extractBriefReview,
  mergeClientReply,
} from '../src/index.js';

describe('Brief Readiness Meter & Cost of Ambiguity', () => {
  it('computes 0–100 readiness and tracks previousScore + positive delta after client replies', async () => {
    const raw = 'Need a modern, clean site quickly ASAP.';
    const initial = await extractBriefReview({
      rawRequest: raw,
      preset: 'landing_page',
    });

    const before = computeBriefReadiness(initial);
    expect(before.score).toBeGreaterThanOrEqual(0);
    expect(before.score).toBeLessThan(80);
    expect(before.previousScore).toBeNull();
    expect(before.delta).toBeNull();
    expect(before.breakdown.verifiedCoverageMax).toBe(40);
    expect(before.breakdown.canonicalDecisionsMax).toBe(40);
    expect(before.breakdown.hygieneMax).toBe(20);

    const reply = `Hard deadline is 2027-05-20.
Pages: Home, Pricing, and FAQ pages.
Features: waitlist form and analytics.
Content owner: Maya Patel will provide final copy and brand assets.
Definition of done: WCAG AA audit complete, staging sign-off, and handoff docs delivered.`;

    const merged = mergeClientReply({
      currentPayload: initial,
      currentSourceText: raw,
      replyText: reply,
      replyNumber: 1,
      preset: 'landing_page',
    });

    const after = computeBriefReadiness(merged.payload, {
      previousScore: before.score,
    });

    expect(after.previousScore).toBe(before.score);
    expect(after.delta).toBe(after.score - before.score);
    expect(after.score).toBeGreaterThan(before.score);
    expect(after.breakdown.resolvedDecisionsCount).toBeGreaterThan(
      before.breakdown.resolvedDecisionsCount,
    );
  });

  it('penalizes quarantined/rejected claims and maps them to unpaid_revision', async () => {
    const raw = 'Budget is $15,000 by 2027-06-01.';
    const base = await extractBriefReview({
      rawRequest: raw,
      preset: 'web_app',
    });

    const cleanReadiness = computeBriefReadiness({
      ...base,
      rejectedClaims: [],
      hallucinationsCaught: 0,
    });
    const withHallucination = computeBriefReadiness({
      ...base,
      rejectedClaims: [
        {
          itemId: 'h-1',
          label: 'Fake SLA',
          category: 'constraint',
          originalStatus: 'Confirmed',
          quote: '99.99% uptime',
          startOffset: 0,
          endOffset: 13,
          reason: 'Not found in rawRequest.',
        },
      ],
      hallucinationsCaught: 1,
    });

    expect(withHallucination.breakdown.quarantinedPenalty).toBe(6);
    expect(withHallucination.score).toBeLessThanOrEqual(cleanReadiness.score);
    const rejectedLine = withHallucination.costOfAmbiguity.items.find(
      (i) => i.kind === 'rejected_claim',
    );
    expect(rejectedLine?.riskCategory).toBe('unpaid_revision');
    expect(rejectedLine?.formula).toContain('2–4h * 1.25 (web_app)');
  });

  it('maps every unresolved item to a risk category with inspectable baseHours * multiplier formulas', async () => {
    const raw = 'Build a modern, simple portal quickly ASAP.';
    const payload = await extractBriefReview({
      rawRequest: raw,
      preset: 'web_app',
    });

    const report = calculateCostOfAmbiguity(payload);
    expect(report.multiplier).toBe(1.25);
    expect(report.items.length).toBeGreaterThan(0);

    const validCategories = new Set([
      'scope_creep',
      'unpaid_revision',
      'timeline_slip',
    ]);
    let sumMin = 0;
    let sumMax = 0;
    for (const item of report.items) {
      expect(validCategories.has(item.riskCategory)).toBe(true);
      expect(item.estimatedMinHours).toBe(
        Math.round(item.baseMinHours * item.multiplier * 10) / 10,
      );
      expect(item.estimatedMaxHours).toBe(
        Math.round(item.baseMaxHours * item.multiplier * 10) / 10,
      );
      expect(item.formula).toContain(
        `${item.baseMinHours}–${item.baseMaxHours}h * ${item.multiplier}`,
      );
      sumMin += item.estimatedMinHours;
      sumMax += item.estimatedMaxHours;
    }

    expect(report.totalMinHours).toBeCloseTo(sumMin, 1);
    expect(report.totalMaxHours).toBeCloseTo(sumMax, 1);
    expect(report.byCategory.timeline_slip.count).toBeGreaterThan(0);
    expect(report.byCategory.unpaid_revision.count).toBeGreaterThan(0);
    expect(report.byCategory.scope_creep.count).toBeGreaterThan(0);
    expect(report.disclaimer).toMatch(/no hidden billing/i);
  });
});
