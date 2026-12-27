import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  CheckCircle2,
  Copy,
  Download,
  Plus,
  Trash2,
} from 'lucide-react';
import {
  MISSING_DECISION_KEYS,
  type MissingDecisionKey,
  type PrioritizedQuestion,
  type QuestionPriority,
} from '@briefready/analyzer';

interface EditableQuestionsPanelProps {
  questions: PrioritizedQuestion[];
  missingDecisions: MissingDecisionKey[];
  onChangeQuestions: (questions: PrioritizedQuestion[]) => void;
  onCopyMarkdown: () => void;
  onDownloadMarkdown?: () => void;
  onCopyPlainText: () => void;
}

const PRIORITIES: QuestionPriority[] = ['high', 'medium', 'low'];

const PRIORITY_IMPACT_ORDER: Record<QuestionPriority, number> = {
  high: 0,
  medium: 1,
  low: 2,
};

const SOURCE_IMPACT_ORDER: Record<PrioritizedQuestion['source'], number> = {
  missing_decision: 0,
  unclear_item: 1,
  vague_flag: 2,
  preset_gap: 3,
  unresolved_field: 4,
};

export function sortQuestionsByUnblockImpact(
  items: readonly PrioritizedQuestion[],
): PrioritizedQuestion[] {
  const sorted = [...items].sort(
    (a, b) =>
      PRIORITY_IMPACT_ORDER[a.priority] - PRIORITY_IMPACT_ORDER[b.priority] ||
      SOURCE_IMPACT_ORDER[a.source] - SOURCE_IMPACT_ORDER[b.source] ||
      a.rank - b.rank,
  );
  return reRank(sorted);
}

function reRank(items: PrioritizedQuestion[]): PrioritizedQuestion[] {
  return items.map((q, idx) => ({ ...q, rank: idx + 1 }));
}

export function EditableQuestionsPanel({
  questions,
  missingDecisions,
  onChangeQuestions,
  onCopyMarkdown,
  onDownloadMarkdown,
  onCopyPlainText,
}: EditableQuestionsPanelProps) {
  const updateQuestion = (
    index: number,
    patch: Partial<PrioritizedQuestion>,
  ) => {
    const next = questions.map((q, i) => (i === index ? { ...q, ...patch } : q));
    onChangeQuestions(reRank(next));
  };

  const move = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= questions.length) return;
    const next = [...questions];
    const [removed] = next.splice(index, 1);
    next.splice(target, 0, removed!);
    onChangeQuestions(reRank(next));
  };

  const remove = (index: number) => {
    onChangeQuestions(reRank(questions.filter((_, i) => i !== index)));
  };

  const addQuestion = () => {
    onChangeQuestions(
      reRank([
        ...questions,
        {
          id: `q-custom-${Date.now()}`,
          rank: questions.length + 1,
          priority: 'medium',
          question: '',
          reason: 'Custom client follow-up question.',
          source: 'unresolved_field',
          missingDecisionKey: null,
          relatedItemId: null,
          relatedTerm: null,
        },
      ]),
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-stone pb-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={addQuestion}
            className="inline-flex items-center gap-1 rounded-md border border-border-strong bg-surface px-2.5 py-1.5 text-xs font-medium text-ink hover:bg-paper"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Add question
          </button>
          <button
            type="button"
            onClick={() => onChangeQuestions(sortQuestionsByUnblockImpact(questions))}
            className="inline-flex items-center gap-1 rounded-md border border-border-stone bg-well px-2.5 py-1.5 text-xs font-medium text-ink-muted hover:border-border-strong hover:text-ink"
            title="Sort client questions by unblock impact (high priority & missing decisions first)"
          >
            <ArrowUpDown className="h-3.5 w-3.5" aria-hidden="true" />
            Sort by unblock impact
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onCopyMarkdown}
            className="inline-flex items-center gap-1.5 rounded-md border border-brand bg-brand px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-brand-hover"
          >
            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            Copy Markdown
          </button>
          {onDownloadMarkdown && (
            <button
              type="button"
              onClick={onDownloadMarkdown}
              className="inline-flex items-center gap-1.5 rounded-md border border-border-strong bg-surface px-2.5 py-1.5 text-xs font-semibold text-ink hover:border-brand hover:bg-brand-soft hover:text-brand"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Download .md
            </button>
          )}
          <button
            type="button"
            onClick={onCopyPlainText}
            className="inline-flex items-center gap-1.5 rounded-md border border-border-strong bg-surface px-2.5 py-1.5 text-xs font-medium text-ink hover:bg-paper"
          >
            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            Copy Plain Text
          </button>
        </div>
      </div>

      {/* Required 5 Decisions Checklist */}
      <div className="space-y-2">
        <h3 className="text-[11px] font-semibold uppercase tracking-wider text-ink-subtle">
          Canonical Decisions
        </h3>
        <div className="flex flex-wrap gap-1.5">
          {MISSING_DECISION_KEYS.map((key) => {
            const isMissing = missingDecisions.includes(key);
            return (
              <span
                key={key}
                className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 font-mono text-[11px] font-medium ${
                  isMissing
                    ? 'border-missing/35 bg-missing-bg text-missing'
                    : 'border-confirmed/35 bg-confirmed-bg text-confirmed'
                }`}
              >
                {!isMissing && (
                  <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                )}
                {key}
                {isMissing ? ' · Missing' : ' · Covered'}
              </span>
            );
          })}
        </div>
      </div>

      {questions.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border-strong p-8 text-center text-sm text-ink-subtle">
          No open client questions. Use &ldquo;Add question&rdquo; to draft one.
        </div>
      ) : (
        <ol className="space-y-2.5">
          {questions.map((q, index) => (
            <li
              key={q.id}
              className="rounded-lg border border-border-stone bg-surface p-3.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-bold text-ink">
                    #{index + 1}
                  </span>
                  <select
                    aria-label={`Question ${index + 1} priority`}
                    value={q.priority}
                    onChange={(e) =>
                      updateQuestion(index, {
                        priority: e.target.value as QuestionPriority,
                      })
                    }
                    className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide focus:outline-none ${
                      q.priority === 'high'
                        ? 'border-missing/40 bg-missing-bg text-missing'
                        : q.priority === 'medium'
                          ? 'border-unclear/40 bg-unclear-bg text-unclear'
                          : 'border-border-stone bg-paper text-ink-muted'
                    }`}
                  >
                    {PRIORITIES.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                  {q.missingDecisionKey && (
                    <span className="rounded bg-missing-bg px-1.5 py-0.5 font-mono text-[10px] font-medium text-missing">
                      {q.missingDecisionKey}
                    </span>
                  )}
                  {q.relatedTerm && (
                    <span className="rounded bg-unclear-bg px-1.5 py-0.5 text-[10px] font-semibold text-unclear">
                      vague: {q.relatedTerm}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={index === 0}
                    onClick={() => move(index, -1)}
                    aria-label={`Move question ${index + 1} up`}
                    className="rounded p-1 text-ink-subtle hover:bg-paper hover:text-ink disabled:opacity-30"
                  >
                    <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    disabled={index === questions.length - 1}
                    onClick={() => move(index, 1)}
                    aria-label={`Move question ${index + 1} down`}
                    className="rounded p-1 text-ink-subtle hover:bg-paper hover:text-ink disabled:opacity-30"
                  >
                    <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => remove(index)}
                    aria-label={`Delete question ${index + 1}`}
                    className="rounded p-1 text-ink-subtle hover:bg-missing-bg hover:text-missing"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <textarea
                rows={2}
                aria-label={`Question ${index + 1} text`}
                value={q.question}
                onChange={(e) =>
                  updateQuestion(index, { question: e.target.value })
                }
                placeholder="Write a clear question for the client..."
                className="mt-2.5 w-full resize-y rounded border border-border-stone bg-paper/35 px-2.5 py-1.5 text-[13px] font-medium leading-relaxed text-ink focus:border-ink focus:bg-surface focus:outline-none"
              />
              <p className="mt-1 text-xs leading-relaxed text-ink-muted">
                {q.reason}
              </p>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
