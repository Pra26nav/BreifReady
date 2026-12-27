import { describe, expect, it } from 'vitest';
import {
  computeBriefReadiness,
  diffBriefRevisions,
  extractBriefReview,
  mergeClientReply,
  type BriefRevisionSnapshot,
} from '../src/index.js';

describe('client reply loop & diffBriefRevisions', () => {
  it('merges reply for messy brief, flips items to Confirmed with provenance, and diffs v1 vs v2', async () => {
    const messyBrief = 'Build a modern website quickly, ASAP, budget TBD.';
    const v1Payload = await extractBriefReview({
      rawRequest: messyBrief,
      preset: 'landing_page',
    });
    const v1Score = computeBriefReadiness(v1Payload).score;

    const reply = `Hard deadline: 2027-05-15 for public launch.
Fixed budget: $12,000 cap for v1.
Pages in scope: Homepage, Pricing page, and Contact page.
Features: Waitlist form, analytics tracking, and mobile responsive layout.
Content owner: Sam Rivera will provide final copy, brand assets, and logo by 2027-04-20.
Definition of done: All unit tests passing, WCAG AA audit complete, staging sign-off, and handoff docs delivered.`;

    const merged = mergeClientReply({
      currentPayload: v1Payload,
      currentSourceText: messyBrief,
      replyText: reply,
      replyNumber: 1,
      preset: 'landing_page',
    });
    const v2Score = computeBriefReadiness(merged.payload, {
      previousScore: v1Score,
    }).score;

    expect(merged.payload.verification.allValid).toBe(true);
    expect(merged.resolvedItems.length).toBeGreaterThan(0);
    expect(merged.auditEntry.source).toBe('client_reply');
    expect(merged.auditEntry.flippedToConfirmedCount).toBe(
      merged.resolvedItems.length,
    );
    expect(v2Score).toBeGreaterThan(v1Score);

    const v1: BriefRevisionSnapshot = {
      version: 'v1',
      label: 'Initial extract',
      timestamp: '2026-12-27T10:00:00.000Z',
      sourceText: messyBrief,
      readinessScore: v1Score,
      payload: v1Payload,
    };
    const v2: BriefRevisionSnapshot = {
      version: 'v2',
      label: 'Client Reply #1',
      timestamp: '2026-12-27T10:05:00.000Z',
      sourceText: merged.combinedSourceText,
      readinessScore: v2Score,
      payload: merged.payload,
    };

    const diff = diffBriefRevisions(v1, v2);
    expect(diff.fromVersion).toBe('v1');
    expect(diff.toVersion).toBe('v2');
    expect(diff.readinessBefore).toBe(v1Score);
    expect(diff.readinessAfter).toBe(v2Score);
    expect(diff.readinessDelta).toBe(v2Score - v1Score);
    expect(diff.statusFlips.length).toBeGreaterThan(0);
    expect(
      diff.statusFlips.every((flip) => flip.toStatus === 'Confirmed'),
    ).toBe(true);
    expect(diff.resolvedDecisions.length).toBeGreaterThan(0);
  });

  it('detects added items, removed items, and silent scope drift between revisions', async () => {
    const basePayload = await extractBriefReview({
      rawRequest: 'Budget is $10,000 by 2027-06-01.',
      preset: 'web_app',
    });

    const v1: BriefRevisionSnapshot = {
      version: 'v1',
      label: 'Initial extract',
      timestamp: '2026-12-27T10:00:00.000Z',
      sourceText: 'Budget is $10,000 by 2027-06-01.',
      readinessScore: 50,
      payload: basePayload,
    };

    const mutatedConfirmed = basePayload.confirmedItems.map((item, idx) =>
      idx === 0
        ? { ...item, quote: `${item.quote} (changed silently)` }
        : item,
    );
    const addedFeature = {
      id: 'drift-feature-99',
      category: 'feature' as const,
      status: 'Confirmed' as const,
      label: 'Unrequested AI chatbot',
      quote: 'AI chatbot',
      startOffset: 0,
      endOffset: 10,
      rationale: 'Added in v2.',
    };

    const v2: BriefRevisionSnapshot = {
      version: 'v2',
      label: 'Revision 2',
      timestamp: '2026-12-27T10:10:00.000Z',
      sourceText: 'AI chatbot. Budget is $10,000 by 2027-06-01.',
      readinessScore: 48,
      payload: {
        ...basePayload,
        confirmedItems: [...mutatedConfirmed, addedFeature],
        missingItems: basePayload.missingItems.slice(1),
      },
    };

    const diff = diffBriefRevisions(v1, v2);
    expect(diff.addedItems.map((i) => i.id)).toContain('drift-feature-99');
    expect(diff.removedItems).toHaveLength(1);
    expect(diff.silentScopeDrift.some((d) => d.kind === 'unrequested_addition')).toBe(true);
    if (basePayload.confirmedItems.length > 0) {
      expect(diff.silentScopeDrift.some((d) => d.kind === 'quote_mutation')).toBe(true);
    }
  });
});
