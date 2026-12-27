import { describe, expect, it } from 'vitest';
import {
  extractBriefReview,
  mergeClientReply,
  TO_BE_CONFIRMED,
} from '@briefready/analyzer';
import {
  createSeedWorkspaceStore,
  deriveOrgInitials,
  formatRevision,
  ORG_ROLES,
  scanCustomVagueTerms,
} from '../src/lib/organizations';

describe('multi-organization state helpers', () => {
  it('seeds Personal (Freelance) and Acme Studio with verified briefs', () => {
    const store = createSeedWorkspaceStore();
    expect(store.organizations.map((o) => o.name)).toEqual([
      'Personal (Freelance)',
      'Acme Studio',
    ]);
    expect(store.briefs.length).toBeGreaterThanOrEqual(4);
    expect(
      store.briefs.some((b) =>
        b.title.includes('Northside Clinic Patient Intake Portal'),
      ),
    ).toBe(true);
    for (const brief of store.briefs) {
      expect(brief.checkedCount).toBeGreaterThan(0);
      expect(brief.verifiedCount).toBe(brief.checkedCount);
    }
  });

  it('derives clean initials badges and revision labels', () => {
    expect(deriveOrgInitials('Personal (Freelance)')).toBe('PF');
    expect(deriveOrgInitials('Acme Studio')).toBe('AS');
    expect(deriveOrgInitials('Harbor')).toBe('HA');
    expect(formatRevision(0)).toBe('REV 1.0');
    expect(formatRevision(2)).toBe('REV 1.2');
    expect(ORG_ROLES).toEqual(['Owner', 'Reviewer', 'Viewer']);
  });

  it('scans custom organization vague terms with exact offsets without duplicating existing flags', () => {
    const text = 'We want a seamless, modern, and intuitive checkout.';
    const existing = [
      {
        term: 'modern',
        quote: 'modern',
        startOffset: text.indexOf('modern'),
        endOffset: text.indexOf('modern') + 6,
        whyRisky: 'built-in',
      },
    ];
    const added = scanCustomVagueTerms(
      text,
      [
        { id: 'c1', term: 'seamless', whyRisky: 'No error/latency spec.' },
        { id: 'c2', term: 'modern', whyRisky: 'Duplicate built-in.' },
        { id: 'c3', term: 'intuitive', whyRisky: 'Needs usability criteria.' },
      ],
      existing,
    );

    expect(added.map((f) => f.term)).toEqual(['seamless', 'intuitive']);
    for (const flag of added) {
      expect(text.slice(flag.startOffset, flag.endOffset)).toBe(flag.quote);
    }
  });

  it('preserves "To be confirmed" defaults for still-unresolved fields after Re-Ingest Reply', async () => {
    const raw = 'Need a portal ASAP.';
    const initial = await extractBriefReview({
      rawRequest: raw,
      preset: 'design_sprint',
    });
    expect(initial.briefDraft.projectTitle).toBe(TO_BE_CONFIRMED);
    expect(initial.briefDraft.summary).toBe(TO_BE_CONFIRMED);
    expect(initial.missingDecisions).toContain('deadline');

    const merged = mergeClientReply({
      currentPayload: initial,
      currentSourceText: raw,
      replyText: 'Hard deadline is 2027-05-15.',
      replyNumber: 1,
      preset: 'design_sprint',
    });

    // Resolved deadline flips; still-ungrounded title/summary remain "To be confirmed"
    expect(merged.resolvedDecisionKeys).toContain('deadline');
    expect(merged.payload.briefDraft.projectTitle).toBe(TO_BE_CONFIRMED);
    expect(merged.payload.briefDraft.summary).toBe(TO_BE_CONFIRMED);
    expect(merged.payload.verification.allValid).toBe(true);
    expect(
      merged.payload.briefDraft.unresolvedFields.every(
        (u) => u.value === TO_BE_CONFIRMED,
      ),
    ).toBe(true);
  });
});
