import { CheckCircle2 } from 'lucide-react';
import {
  MISSING_DECISION_KEYS,
  type MissingDecisionKey,
  type PrioritizedQuestion,
} from '@briefready/analyzer';

interface QuestionsPanelProps {
  questions: PrioritizedQuestion[];
  missingDecisions: MissingDecisionKey[];
}

function PriorityBadge({ priority }: { priority: PrioritizedQuestion['priority'] }) {
  if (priority === 'high') {
    return (
      <span className="rounded-full bg-missing-bg px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-missing">
        High
      </span>
    );
  }
  if (priority === 'medium') {
    return (
      <span className="rounded-full bg-unclear-bg px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-unclear">
        Medium
      </span>
    );
  }
  return (
    <span className="rounded-full bg-paper px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-ink-muted">
      Low
    </span>
  );
}

export function QuestionsPanel({
  questions,
  missingDecisions,
}: QuestionsPanelProps) {
  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <h3 className="text-[11px] font-semibold uppercase tracking-wider text-ink-subtle">
          Required Decision Checklist
        </h3>
        <div className="flex flex-wrap gap-1.5">
          {MISSING_DECISION_KEYS.map((key) => {
            const isMissing = missingDecisions.includes(key);
            return (
              <span
                key={key}
                className={`inline-flex items-center gap-1 rounded-md px-2 py-1 font-mono text-[11px] font-medium ${
                  isMissing
                    ? 'bg-missing-bg text-missing ring-1 ring-missing/20'
                    : 'bg-confirmed-bg text-confirmed ring-1 ring-confirmed/20'
                }`}
              >
                {!isMissing && (
                  <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                )}
                {key}
                {isMissing ? ' (missing)' : ''}
              </span>
            );
          })}
        </div>
      </div>

      {questions.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border-strong p-8 text-center text-sm text-ink-subtle">
          No open client questions — all tracked decisions are grounded.
        </div>
      ) : (
        <ol className="space-y-2.5">
          {questions.map((q) => (
            <li
              key={q.id}
              className="rounded-lg border border-border-stone bg-surface p-3.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-semibold text-ink-subtle">
                    #{q.rank}
                  </span>
                  <PriorityBadge priority={q.priority} />
                  {q.missingDecisionKey && (
                    <span className="rounded bg-missing-bg px-1.5 py-0.5 font-mono text-[10px] font-medium text-missing">
                      {q.missingDecisionKey}
                    </span>
                  )}
                  {q.relatedTerm && (
                    <span className="rounded bg-unclear-bg px-1.5 py-0.5 text-[10px] font-medium text-unclear">
                      vague: {q.relatedTerm}
                    </span>
                  )}
                </div>
                <span className="text-[10px] uppercase tracking-wide text-ink-subtle">
                  {q.source.replace(/_/g, ' ')}
                </span>
              </div>
              <p className="mt-2 text-[13px] font-medium leading-relaxed text-ink">
                {q.question}
              </p>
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
