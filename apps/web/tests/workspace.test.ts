import { describe, expect, it } from 'vitest';
import {
  extractBriefReview,
  type RolePreset,
} from '@briefready/analyzer';
import {
  formatEditedBriefAsMarkdown,
  formatEditedBriefAsPlainText,
} from '../src/lib/formatters';
import { SAMPLE_REQUESTS } from '../src/lib/samples';

describe('web sample requests integrity', () => {
  const presets: RolePreset[] = ['web_app', 'landing_page', 'design_sprint'];

  it('validates all 3 sample requests across all 3 presets with 100% exact substring citations', async () => {
    for (const sample of SAMPLE_REQUESTS) {
      for (const preset of presets) {
        const payload = await extractBriefReview({
          rawRequest: sample.text,
          preset,
        });

        expect(payload.verification.allValid).toBe(true);
        expect(payload.verification.failures).toEqual([]);
        expect(payload.guardReport.droppedCount).toBe(0);

        for (const item of [...payload.confirmedItems, ...payload.unclearItems]) {
          expect(sample.text.slice(item.startOffset!, item.endOffset!)).toBe(
            item.quote,
          );
        }
        for (const flag of payload.vagueFlags) {
          expect(sample.text.slice(flag.startOffset, flag.endOffset)).toBe(
            flag.quote,
          );
        }
      }
    }
  });

  it('flags vague terms and missing decisions on the vague sample, and grounds the clearer spec', async () => {
    const vague = SAMPLE_REQUESTS.find((s) => s.id === 'vague')!;
    const clear = SAMPLE_REQUESTS.find((s) => s.id === 'clear')!;

    const vaguePayload = await extractBriefReview({
      rawRequest: vague.text,
      preset: vague.defaultPreset,
    });
    const clearPayload = await extractBriefReview({
      rawRequest: clear.text,
      preset: clear.defaultPreset,
    });

    expect(vaguePayload.vagueFlags.length).toBeGreaterThanOrEqual(6);
    expect(vaguePayload.missingDecisions.length).toBe(5);
    expect(vaguePayload.briefDraft.projectTitle).toBe('To be confirmed');

    expect(clearPayload.vagueFlags.length).toBe(0);
    expect(clearPayload.missingDecisions.length).toBe(0);
    expect(clearPayload.briefDraft.projectTitle).toBe('Northwind Partner Portal');
  });
});

describe('brief export formatters', () => {
  it('preserves user edits and falls back to "To be confirmed" for blank fields', async () => {
    const payload = await extractBriefReview({
      rawRequest: 'Need a modern site ASAP.',
      preset: 'landing_page',
    });

    const md = formatEditedBriefAsMarkdown({
      projectTitle: '',
      summary: 'Custom edited summary.',
      scopeItems: [],
      deliverablesChecklist: [],
      questions: [
        {
          id: 'q-1',
          rank: 1,
          priority: 'high',
          question: 'When is the exact launch date?',
          reason: 'Schedule risk.',
          source: 'missing_decision',
          missingDecisionKey: 'deadline',
          relatedItemId: null,
          relatedTerm: null,
        },
      ],
      preset: 'landing_page',
      modelUsage: payload.modelUsage,
    });

    const plain = formatEditedBriefAsPlainText({
      projectTitle: '',
      summary: 'Custom edited summary.',
      scopeItems: [],
      deliverablesChecklist: [],
      questions: [
        {
          id: 'q-1',
          rank: 1,
          priority: 'high',
          question: 'When is the exact launch date?',
          reason: 'Schedule risk.',
          source: 'missing_decision',
          missingDecisionKey: 'deadline',
          relatedItemId: null,
          relatedTerm: null,
        },
      ],
      preset: 'landing_page',
      modelUsage: payload.modelUsage,
    });

    expect(md).toContain('# To be confirmed');
    expect(md).toContain('Custom edited summary.');
    expect(md).toContain('When is the exact launch date?');
    expect(plain).toContain('TO BE CONFIRMED');
    expect(plain).toContain('Custom edited summary.');
    expect(plain).toContain('When is the exact launch date?');
  });
});
