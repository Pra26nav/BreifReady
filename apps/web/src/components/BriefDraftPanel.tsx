import { useState } from 'react';
import { Check, CheckSquare, Copy, FileText, Square } from 'lucide-react';
import {
  TO_BE_CONFIRMED,
  formatReviewAsMarkdown,
  type ReviewPayload,
} from '@briefready/analyzer';

interface BriefDraftPanelProps {
  payload: ReviewPayload;
}

export function BriefDraftPanel({ payload }: BriefDraftPanelProps) {
  const { briefDraft } = payload;
  const [copiedKind, setCopiedKind] = useState<'md' | 'json' | null>(null);

  const copy = async (kind: 'md' | 'json') => {
    const content =
      kind === 'md'
        ? formatReviewAsMarkdown(payload)
        : JSON.stringify(briefDraft, null, 2);
    await navigator.clipboard.writeText(content);
    setCopiedKind(kind);
    window.setTimeout(() => setCopiedKind(null), 1800);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border-stone pb-4">
        <div className="space-y-1">
          <div className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-ink-subtle">
            <FileText className="h-3.5 w-3.5" aria-hidden="true" />
            Brief Draft
          </div>
          <h2 className="font-serif text-2xl font-medium tracking-tight text-ink">
            {briefDraft.projectTitle}
          </h2>
          {briefDraft.projectTitle === TO_BE_CONFIRMED && (
            <p className="text-xs text-missing">
              Ungrounded — no explicit title line detected in rawRequest.
            </p>
          )}
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => copy('md')}
            className="inline-flex items-center gap-1.5 rounded-md border border-border-stone bg-surface px-2.5 py-1.5 text-xs font-medium text-ink hover:border-border-strong hover:bg-paper"
          >
            {copiedKind === 'md' ? (
              <Check className="h-3.5 w-3.5 text-confirmed" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
            {copiedKind === 'md' ? 'Copied' : 'Copy Markdown'}
          </button>
          <button
            type="button"
            onClick={() => copy('json')}
            className="inline-flex items-center gap-1.5 rounded-md border border-border-stone bg-surface px-2.5 py-1.5 text-xs font-medium text-ink hover:border-border-strong hover:bg-paper"
          >
            {copiedKind === 'json' ? (
              <Check className="h-3.5 w-3.5 text-confirmed" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
            {copiedKind === 'json' ? 'Copied' : 'Copy JSON'}
          </button>
        </div>
      </div>

      <section className="space-y-1.5">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-subtle">
          Summary
        </h3>
        <p
          className={`text-sm leading-relaxed ${
            briefDraft.summary === TO_BE_CONFIRMED
              ? 'font-medium text-missing'
              : 'text-ink'
          }`}
        >
          {briefDraft.summary}
        </p>
      </section>

      <section className="space-y-2.5">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-subtle">
          Deliverables Checklist
        </h3>
        <ul className="divide-y divide-border-stone rounded-lg border border-border-stone bg-surface">
          {briefDraft.deliverablesChecklist.map((item) => {
            const isConfirmed = item.status === 'Confirmed';
            const isMissing = item.status === 'Missing';
            return (
              <li key={item.id} className="flex items-start gap-3 p-3.5">
                {isConfirmed ? (
                  <CheckSquare
                    className="mt-0.5 h-4 w-4 shrink-0 text-confirmed"
                    aria-hidden="true"
                  />
                ) : (
                  <Square
                    className={`mt-0.5 h-4 w-4 shrink-0 ${
                      isMissing ? 'text-missing' : 'text-unclear'
                    }`}
                    aria-hidden="true"
                  />
                )}
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[13px] font-medium text-ink">
                      {item.label}
                    </span>
                    <span
                      className={`text-[11px] font-medium ${
                        isConfirmed
                          ? 'text-confirmed'
                          : isMissing
                            ? 'text-missing'
                            : 'text-unclear'
                      }`}
                    >
                      {item.status}
                    </span>
                  </div>
                  <p
                    className={`text-xs leading-relaxed ${
                      item.value === TO_BE_CONFIRMED
                        ? 'font-medium text-missing'
                        : 'text-ink-muted'
                    }`}
                  >
                    {item.value}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="space-y-2.5">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-subtle">
          Scope Items ({briefDraft.scopeItems.length})
        </h3>
        <ul className="space-y-2">
          {briefDraft.scopeItems.map((scope) => (
            <li
              key={scope.id}
              className="rounded-lg border border-border-stone bg-paper/45 px-3.5 py-2.5 text-[13px]"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-medium text-ink">{scope.label}</span>
                <span
                  className={`text-[11px] font-medium ${
                    scope.status === 'Confirmed'
                      ? 'text-confirmed'
                      : scope.status === 'Unclear'
                        ? 'text-unclear'
                        : 'text-missing'
                  }`}
                >
                  {scope.status}
                </span>
              </div>
              <p
                className={`mt-1 text-xs leading-relaxed ${
                  scope.value === TO_BE_CONFIRMED
                    ? 'font-medium text-missing'
                    : 'text-ink-muted'
                }`}
              >
                {scope.value}
              </p>
            </li>
          ))}
        </ul>
      </section>

      <section className="space-y-2.5">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-subtle">
          Unresolved Fields ({briefDraft.unresolvedFields.length})
        </h3>
        {briefDraft.unresolvedFields.length === 0 ? (
          <p className="text-xs font-medium text-confirmed">
            All tracked fields are grounded in rawRequest.
          </p>
        ) : (
          <ul className="space-y-2">
            {briefDraft.unresolvedFields.map((field) => (
              <li
                key={field.field}
                className="flex flex-wrap items-start justify-between gap-2 rounded-lg border border-missing/20 bg-missing-bg/60 px-3.5 py-2.5 text-xs"
              >
                <div>
                  <span className="font-mono font-medium text-ink">
                    {field.field}
                  </span>
                  <p className="mt-0.5 text-ink-muted">{field.reason}</p>
                </div>
                <span className="shrink-0 rounded bg-surface px-2 py-0.5 font-medium text-missing ring-1 ring-missing/25">
                  {field.value}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
