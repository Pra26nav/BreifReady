import { describe, expect, it } from 'vitest';
import type { PrioritizedQuestion } from '@briefready/analyzer';
import { sortQuestionsByUnblockImpact } from '../src/components/EditableQuestionsPanel.js';
import { formatEditedBriefAsMarkdown } from '../src/lib/formatters.js';

describe('workspace refinements', () => {
  it('sorts client questions by unblock impact and re-ranks 1..N', () => {
    const unsorted: PrioritizedQuestion[] = [
      {
        id: 'q-low',
        rank: 1,
        priority: 'low',
        question: 'What is the project title?',
        reason: 'Polish.',
        source: 'unresolved_field',
        missingDecisionKey: null,
        relatedItemId: null,
        relatedTerm: null,
      },
      {
        id: 'q-med-vague',
        rank: 2,
        priority: 'medium',
        question: 'Define modern.',
        reason: 'Vague term.',
        source: 'vague_flag',
        missingDecisionKey: null,
        relatedItemId: null,
        relatedTerm: 'modern',
      },
      {
        id: 'q-high-unclear',
        rank: 3,
        priority: 'high',
        question: 'Confirm drifted quote.',
        reason: 'Span mismatch.',
        source: 'unclear_item',
        missingDecisionKey: null,
        relatedItemId: 'item-2',
        relatedTerm: null,
      },
      {
        id: 'q-high-missing',
        rank: 4,
        priority: 'high',
        question: 'What is the deadline?',
        reason: 'Missing canonical decision.',
        source: 'missing_decision',
        missingDecisionKey: 'deadline',
        relatedItemId: 'missing-decision-deadline',
        relatedTerm: null,
      },
    ];

    const sorted = sortQuestionsByUnblockImpact(unsorted);
    expect(sorted.map((q) => q.id)).toEqual([
      'q-high-missing',
      'q-high-unclear',
      'q-med-vague',
      'q-low',
    ]);
    expect(sorted.map((q) => q.rank)).toEqual([1, 2, 3, 4]);
  });

  it('defaults blank or whitespace-only brief fields to "To be confirmed" in Markdown', () => {
    const md = formatEditedBriefAsMarkdown({
      projectTitle: '   ',
      summary: '',
      scopeItems: [
        {
          id: 's-1',
          label: 'Scope',
          value: '   ',
          status: 'Missing',
          sourceItemIds: [],
        },
      ],
      deliverablesChecklist: [
        {
          id: 'd-1',
          label: 'Homepage',
          value: '',
          status: 'Missing',
          required: true,
          sourceItemIds: [],
        },
      ],
      questions: [],
      preset: 'landing_page',
      modelUsage: {
        mode: 'deterministic_fallback',
        provider: 'briefready-local',
        model: 'deterministic-rules-v1',
        usedFallback: true,
        fallbackReason: null,
        promptTokens: 0,
        completionTokens: 0,
        totalTokens: 0,
        estimatedCostUsd: 0,
        latencyMs: 1,
      },
    });

    expect(md).toContain('# To be confirmed');
    expect(md).toContain('## Summary\nTo be confirmed');
    expect(md).toContain('- **[Missing] Scope:** To be confirmed');
    expect(md).toContain('- [ ] **Homepage** (Missing) — To be confirmed');
  });
});
