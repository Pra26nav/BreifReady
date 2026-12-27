import { AlertTriangle, CheckCircle2, LocateFixed, ShieldAlert } from 'lucide-react';
import type {
  AdversarialCheckReport,
  AdversarialFinding,
  DisagreementKind,
} from '@briefready/analyzer';

interface DisagreementsPanelProps {
  report: AdversarialCheckReport;
  onHighlightEvidence?: (finding: AdversarialFinding) => void;
}

const KIND_META: Record<
  DisagreementKind,
  { label: string; badgeClass: string; cardClass: string }
> = {
  pass1_disagreement: {
    label: 'Pass 1 Disagreement',
    badgeClass: 'border-missing-border bg-missing-bg text-missing',
    cardClass: 'border-missing-border bg-missing-bg/35',
  },
  missed_constraint: {
    label: 'Missed Constraint',
    badgeClass: 'border-unclear-border bg-unclear-bg text-unclear',
    cardClass: 'border-unclear-border bg-unclear-bg/35',
  },
  hidden_assumption: {
    label: 'Hidden Assumption',
    badgeClass: 'border-border-strong bg-well text-ink',
    cardClass: 'border-border-stone bg-well/40',
  },
};

export function DisagreementsPanel({
  report,
  onHighlightEvidence,
}: DisagreementsPanelProps) {
  return (
    <section
      data-testid="disagreements-subpanel"
      className="space-y-3 rounded-xl border border-border-stone bg-surface p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-stone pb-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-ink">
            <ShieldAlert className="h-3.5 w-3.5 text-unclear" aria-hidden="true" />
            Disagreements (Adversarial Self-Check)
          </span>
          <span className="rounded bg-well px-1.5 py-0.5 font-mono text-[10.5px] text-ink-muted">
            {report.mode}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10.5px]">
          <span className="rounded border border-missing-border/70 bg-missing-bg px-1.5 py-0.5 text-missing">
            disagreements: {report.disagreementCount}
          </span>
          <span className="rounded border border-unclear-border/70 bg-unclear-bg px-1.5 py-0.5 text-unclear">
            constraints: {report.missedConstraintCount}
          </span>
          <span className="rounded border border-border-strong bg-well px-1.5 py-0.5 text-ink">
            assumptions: {report.hiddenAssumptionCount}
          </span>
        </div>
      </div>

      {report.passedWithoutDisagreements ? (
        <div className="flex items-center gap-2 rounded-lg border border-confirmed-border/70 bg-confirmed-bg/50 px-3 py-2.5 text-xs text-confirmed">
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            Adversarial critic found no disagreements, missed constraints, or
            hidden assumptions against Pass 1.
          </span>
        </div>
      ) : (
        <ul className="space-y-2.5">
          {report.findings.map((finding) => {
            const meta = KIND_META[finding.kind];
            const canHighlight =
              Boolean(onHighlightEvidence) &&
              finding.startOffset !== null &&
              finding.endOffset !== null;

            return (
              <li
                key={finding.id}
                className={`rounded-lg border p-3.5 text-xs ${meta.cardClass}`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10.5px] font-semibold ${meta.badgeClass}`}
                    >
                      <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                      {meta.label}
                    </span>
                    <span className="rounded bg-surface px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase text-ink-muted">
                      {finding.severity}
                    </span>
                  </div>
                  {finding.startOffset !== null && finding.endOffset !== null && (
                    <span className="font-mono text-[10.5px] text-ink-subtle">
                      [{finding.startOffset}, {finding.endOffset})
                    </span>
                  )}
                </div>

                <h4 className="mt-2 text-[13px] font-semibold text-ink">
                  {finding.title}
                </h4>
                <p className="mt-1 leading-relaxed text-ink-muted">
                  {finding.detail}
                </p>

                {finding.evidenceQuote && (
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-md border border-border-stone bg-surface px-2.5 py-1.5">
                    <span className="font-mono text-[11px] text-ink">
                      &ldquo;{finding.evidenceQuote}&rdquo;
                    </span>
                    {canHighlight && (
                      <button
                        type="button"
                        onClick={() => onHighlightEvidence?.(finding)}
                        className="inline-flex items-center gap-1 rounded border border-border-strong bg-well px-2 py-0.5 text-[10.5px] font-semibold text-ink hover:border-brand hover:text-brand"
                      >
                        <LocateFixed className="h-3 w-3" aria-hidden="true" />
                        Highlight
                      </button>
                    )}
                  </div>
                )}

                <p className="mt-2 text-[11.5px] font-medium text-ink">
                  Action: {finding.recommendation}
                </p>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
