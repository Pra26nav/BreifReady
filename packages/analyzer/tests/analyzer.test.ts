import { describe, expect, it } from 'vitest';
import {
  AnalysisResultSchema,
  ExtractedItemSchema,
  ROLE_PRESETS,
  TO_BE_CONFIRMED,
  VagueFlagSchema,
  analyzeBrief,
  buildDefaultBriefDraft,
  formatBriefDraftAsMarkdown,
  runVagueLexiconPass,
  verifyGrounding,
  verifyQuoteSubstring,
} from '../src/index.js';

describe('runVagueLexiconPass', () => {
  it('flags all six required vague terms with exact character offsets', () => {
    const raw =
      'Build a modern, simple, clean, scalable, user-friendly site ASAP.';
    const flags = runVagueLexiconPass(raw);

    const terms = flags.map((f) => f.term);
    expect(terms).toEqual([
      'modern',
      'simple',
      'clean',
      'scalable',
      'user-friendly',
      'ASAP',
    ]);

    for (const flag of flags) {
      expect(VagueFlagSchema.parse(flag)).toEqual(flag);
      expect(raw.slice(flag.startOffset, flag.endOffset)).toBe(flag.quote);
      expect(flag.whyRisky.length).toBeGreaterThan(15);
    }
  });

  it('preserves original casing, repeated occurrences, and CRLF offsets', () => {
    const raw = 'Make it Modern.\r\nKeep it user friendly and modern ASAP, asap!';
    const flags = runVagueLexiconPass(raw);

    expect(flags.map((f) => [f.term, f.quote])).toEqual([
      ['modern', 'Modern'],
      ['user-friendly', 'user friendly'],
      ['modern', 'modern'],
      ['ASAP', 'ASAP'],
      ['ASAP', 'asap'],
    ]);

    for (const flag of flags) {
      expect(raw.slice(flag.startOffset, flag.endOffset)).toBe(flag.quote);
    }
  });

  it('does not falsely match substrings inside unrelated words', () => {
    const raw = 'Modernize simply cleanly scalability asapish';
    const flags = runVagueLexiconPass(raw);
    expect(flags).toEqual([]);
  });
});

describe('verifyQuoteSubstring & verifyGrounding', () => {
  it('detects tampered quotes and out-of-bounds offsets', () => {
    const raw = 'We need a clean dashboard by May 15.';
    expect(verifyQuoteSubstring(raw, 'clean', 10, 15)).toEqual({ ok: true });

    const tampered = verifyQuoteSubstring(raw, 'dirty', 10, 15);
    expect(tampered.ok).toBe(false);

    const report = verifyGrounding(
      raw,
      [
        {
          term: 'clean',
          quote: 'dirty',
          startOffset: 10,
          endOffset: 15,
          whyRisky: 'test',
        },
      ],
      [],
    );
    expect(report.allValid).toBe(false);
    expect(report.failures).toHaveLength(1);
    expect(report.failures[0]?.kind).toBe('vague_flag');
  });
});

describe('analyzeBrief', () => {
  it('validates all sample presets and verifies every emitted quote exists verbatim', () => {
    const presets = ['web_app', 'landing_page', 'design_sprint'] as const;

    for (const preset of presets) {
      const raw = ROLE_PRESETS[preset].sampleInput;
      const result = analyzeBrief(raw, preset);

      expect(() => AnalysisResultSchema.parse(result)).not.toThrow();
      expect(result.verification.allValid).toBe(true);
      expect(result.verification.failures).toEqual([]);
      expect(result.verification.checkedCount).toBeGreaterThan(0);

      for (const flag of result.vagueFlags) {
        expect(raw.slice(flag.startOffset, flag.endOffset)).toBe(flag.quote);
      }

      for (const item of result.extractedItems) {
        expect(() => ExtractedItemSchema.parse(item)).not.toThrow();
        if (item.status === 'Missing') {
          expect(item.quote).toBe('');
          expect(item.startOffset).toBeNull();
          expect(item.endOffset).toBeNull();
        } else {
          expect(item.startOffset).not.toBeNull();
          expect(item.endOffset).not.toBeNull();
          expect(raw.slice(item.startOffset!, item.endOffset!)).toBe(item.quote);
        }
      }
    }
  });

  it('defaults ungrounded BriefDraft fields to "To be confirmed" and flags Missing items', () => {
    const raw = 'Need help ASAP.';
    const result = analyzeBrief(raw, 'web_app');

    expect(result.briefDraft.projectTitle).toBe(TO_BE_CONFIRMED);
    expect(result.briefDraft.summary).toBe(TO_BE_CONFIRMED);
    expect(result.briefDraft.unresolvedFields.length).toBeGreaterThan(0);
    expect(
      result.briefDraft.unresolvedFields.every(
        (u) => u.value === TO_BE_CONFIRMED,
      ),
    ).toBe(true);

    const missing = result.extractedItems.filter((i) => i.status === 'Missing');
    expect(missing.length).toBeGreaterThan(0);

    const md = formatBriefDraftAsMarkdown(result);
    expect(md).toContain('# To be confirmed');
    expect(md).toContain('`ASAP`');
  });

  it('produces a valid default BriefDraft where ungrounded values are "To be confirmed"', () => {
    const draft = buildDefaultBriefDraft();
    expect(draft.projectTitle).toBe(TO_BE_CONFIRMED);
    expect(draft.summary).toBe(TO_BE_CONFIRMED);
    expect(draft.scopeItems[0]?.value).toBe(TO_BE_CONFIRMED);
    expect(draft.deliverablesChecklist[0]?.value).toBe(TO_BE_CONFIRMED);
  });

  it('marks clauses with vague words as Unclear and concrete clauses as Confirmed', () => {
    const raw =
      'Project: Q2 Redesign\nWe need a modern dashboard for clients.\nBudget is $12,000.';
    const result = analyzeBrief(raw, 'web_app');

    const dashboardItem = result.extractedItems.find(
      (item) =>
        item.category === 'deliverable' && item.quote.includes('dashboard'),
    );
    expect(dashboardItem?.status).toBe('Unclear');

    const budgetItem = result.extractedItems.find(
      (item) => item.category === 'constraint' && item.quote.includes('$12,000'),
    );
    expect(budgetItem?.status).toBe('Confirmed');
  });
});
