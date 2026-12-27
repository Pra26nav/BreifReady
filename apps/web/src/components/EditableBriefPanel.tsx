import {
  CheckSquare,
  Download,
  Plus,
  Square,
  Trash2,
  Copy,
  FileText,
} from 'lucide-react';
import {
  TO_BE_CONFIRMED,
  type BriefDeliverableItem,
  type BriefScopeItem,
  type ItemStatus,
} from '@briefready/analyzer';

interface EditableBriefPanelProps {
  projectTitle: string;
  summary: string;
  scopeItems: BriefScopeItem[];
  deliverablesChecklist: BriefDeliverableItem[];
  onChangeTitle: (value: string) => void;
  onChangeSummary: (value: string) => void;
  onChangeScopeItems: (items: BriefScopeItem[]) => void;
  onChangeDeliverables: (items: BriefDeliverableItem[]) => void;
  onCopyMarkdown: () => void;
  onDownloadMarkdown?: () => void;
  onCopyPlainText: () => void;
}

const STATUS_OPTIONS: ItemStatus[] = ['Confirmed', 'Unclear', 'Missing'];

function isUnresolved(value: string): boolean {
  const trimmed = value.trim();
  return trimmed.length === 0 || trimmed === TO_BE_CONFIRMED;
}

export function EditableBriefPanel({
  projectTitle,
  summary,
  scopeItems,
  deliverablesChecklist,
  onChangeTitle,
  onChangeSummary,
  onChangeScopeItems,
  onChangeDeliverables,
  onCopyMarkdown,
  onDownloadMarkdown,
  onCopyPlainText,
}: EditableBriefPanelProps) {
  const updateScope = (index: number, patch: Partial<BriefScopeItem>) => {
    const next = scopeItems.map((item, i) =>
      i === index ? { ...item, ...patch } : item,
    );
    onChangeScopeItems(next);
  };

  const addScope = () => {
    onChangeScopeItems([
      ...scopeItems,
      {
        id: `scope-custom-${Date.now()}`,
        label: 'New scope item',
        value: TO_BE_CONFIRMED,
        status: 'Missing',
        sourceItemIds: [],
      },
    ]);
  };

  const removeScope = (index: number) => {
    onChangeScopeItems(scopeItems.filter((_, i) => i !== index));
  };

  const updateDeliverable = (
    index: number,
    patch: Partial<BriefDeliverableItem>,
  ) => {
    const next = deliverablesChecklist.map((item, i) =>
      i === index ? { ...item, ...patch } : item,
    );
    onChangeDeliverables(next);
  };

  const addDeliverable = () => {
    onChangeDeliverables([
      ...deliverablesChecklist,
      {
        id: `deliv-custom-${Date.now()}`,
        label: 'New deliverable',
        value: TO_BE_CONFIRMED,
        status: 'Missing',
        required: true,
        sourceItemIds: [],
      },
    ]);
  };

  const removeDeliverable = (index: number) => {
    onChangeDeliverables(deliverablesChecklist.filter((_, i) => i !== index));
  };

  const toggleDeliverableCheck = (index: number) => {
    const current = deliverablesChecklist[index]!;
    const nextStatus: ItemStatus =
      current.status === 'Confirmed' ? 'Unclear' : 'Confirmed';
    updateDeliverable(index, { status: nextStatus });
  };

  return (
    <div className="space-y-6">
      {/* Action Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-stone pb-3">
        <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-ink-subtle">
          <FileText className="h-3.5 w-3.5" aria-hidden="true" />
          Editable Brief &amp; Deliverables Checklist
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

      {/* Project Title */}
      <section className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor="brief-project-title"
            className="text-xs font-semibold uppercase tracking-wider text-ink-subtle"
          >
            Project Title
          </label>
          {isUnresolved(projectTitle) && (
            <span className="rounded bg-missing-bg px-2 py-0.5 text-[11px] font-semibold text-missing">
              To be confirmed
            </span>
          )}
        </div>
        <input
          id="brief-project-title"
          type="text"
          value={projectTitle}
          onChange={(e) => onChangeTitle(e.target.value)}
          onBlur={() => {
            if (!projectTitle.trim()) onChangeTitle(TO_BE_CONFIRMED);
          }}
          placeholder={TO_BE_CONFIRMED}
          className={`w-full rounded-lg border bg-surface px-3 py-2 font-serif text-xl font-medium text-ink focus:border-ink focus:outline-none ${
            isUnresolved(projectTitle)
              ? 'border-missing/50 bg-missing-bg/30'
              : 'border-border-stone'
          }`}
        />
      </section>

      {/* Summary */}
      <section className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor="brief-summary"
            className="text-xs font-semibold uppercase tracking-wider text-ink-subtle"
          >
            Summary
          </label>
          {isUnresolved(summary) && (
            <span className="rounded bg-missing-bg px-2 py-0.5 text-[11px] font-semibold text-missing">
              To be confirmed
            </span>
          )}
        </div>
        <textarea
          id="brief-summary"
          rows={3}
          value={summary}
          onChange={(e) => onChangeSummary(e.target.value)}
          onBlur={() => {
            if (!summary.trim()) onChangeSummary(TO_BE_CONFIRMED);
          }}
          placeholder={TO_BE_CONFIRMED}
          className={`w-full resize-y rounded-lg border bg-surface px-3 py-2 text-sm leading-relaxed text-ink focus:border-ink focus:outline-none ${
            isUnresolved(summary)
              ? 'border-missing/50 bg-missing-bg/30'
              : 'border-border-stone'
          }`}
        />
      </section>

      {/* Deliverables Checklist */}
      <section aria-labelledby="checklist-heading" className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h3
            id="checklist-heading"
            className="text-xs font-semibold uppercase tracking-wider text-ink-subtle"
          >
            Deliverables Checklist ({deliverablesChecklist.length})
          </h3>
          <button
            type="button"
            onClick={addDeliverable}
            className="inline-flex items-center gap-1 rounded-md border border-border-stone bg-surface px-2 py-1 text-xs font-medium text-ink hover:border-ink hover:bg-paper"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Add deliverable
          </button>
        </div>

        <ul className="space-y-2.5">
          {deliverablesChecklist.map((item, index) => {
            const unresolved = isUnresolved(item.value) || item.status === 'Missing';
            return (
              <li
                key={item.id}
                className={`rounded-lg border p-3.5 ${
                  unresolved
                    ? 'border-missing/35 bg-missing-bg/25'
                    : 'border-border-stone bg-surface'
                }`}
              >
                <div className="flex items-start gap-2.5">
                  <button
                    type="button"
                    onClick={() => toggleDeliverableCheck(index)}
                    aria-label={
                      item.status === 'Confirmed'
                        ? `Mark "${item.label}" as unclear`
                        : `Mark "${item.label}" as confirmed`
                    }
                    className="mt-1 shrink-0 rounded text-ink hover:opacity-80"
                  >
                    {item.status === 'Confirmed' ? (
                      <CheckSquare
                        className="h-4 w-4 text-confirmed"
                        aria-hidden="true"
                      />
                    ) : (
                      <Square
                        className={`h-4 w-4 ${
                          item.status === 'Missing'
                            ? 'text-missing'
                            : 'text-unclear'
                        }`}
                        aria-hidden="true"
                      />
                    )}
                  </button>

                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        aria-label={`Deliverable ${index + 1} label`}
                        value={item.label}
                        onChange={(e) =>
                          updateDeliverable(index, { label: e.target.value })
                        }
                        className="min-w-[180px] flex-1 rounded border border-border-stone bg-surface px-2 py-1 text-[13px] font-semibold text-ink focus:border-ink focus:outline-none"
                      />
                      <select
                        aria-label={`Deliverable ${index + 1} status`}
                        value={item.status}
                        onChange={(e) =>
                          updateDeliverable(index, {
                            status: e.target.value as ItemStatus,
                          })
                        }
                        className="rounded border border-border-stone bg-surface px-2 py-1 text-xs font-medium text-ink focus:border-ink focus:outline-none"
                      >
                        {STATUS_OPTIONS.map((status) => (
                          <option key={status} value={status}>
                            {status}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => removeDeliverable(index)}
                        aria-label={`Remove deliverable "${item.label}"`}
                        className="rounded p-1 text-ink-subtle hover:bg-missing-bg hover:text-missing"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>

                    <div className="space-y-1">
                      <input
                        type="text"
                        aria-label={`Deliverable ${index + 1} details`}
                        value={item.value}
                        onChange={(e) =>
                          updateDeliverable(index, { value: e.target.value })
                        }
                        onBlur={() => {
                          if (!item.value.trim()) {
                            updateDeliverable(index, {
                              value: TO_BE_CONFIRMED,
                              status: 'Missing',
                            });
                          }
                        }}
                        placeholder={TO_BE_CONFIRMED}
                        className={`w-full rounded border bg-surface px-2 py-1 text-xs text-ink focus:border-ink focus:outline-none ${
                          isUnresolved(item.value)
                            ? 'border-missing/50 font-medium text-missing'
                            : 'border-border-stone'
                        }`}
                      />
                      {isUnresolved(item.value) && (
                        <p className="text-[11px] font-semibold text-missing">
                          Unresolved slot — explicitly marked To be confirmed
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      {/* Scope Items */}
      <section aria-labelledby="scope-heading" className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h3
            id="scope-heading"
            className="text-xs font-semibold uppercase tracking-wider text-ink-subtle"
          >
            Scope Items ({scopeItems.length})
          </h3>
          <button
            type="button"
            onClick={addScope}
            className="inline-flex items-center gap-1 rounded-md border border-border-stone bg-surface px-2 py-1 text-xs font-medium text-ink hover:border-ink hover:bg-paper"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Add scope item
          </button>
        </div>

        <ul className="space-y-2">
          {scopeItems.map((scope, index) => (
            <li
              key={scope.id}
              className="space-y-2 rounded-lg border border-border-stone bg-paper/45 p-3"
            >
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  aria-label={`Scope item ${index + 1} label`}
                  value={scope.label}
                  onChange={(e) => updateScope(index, { label: e.target.value })}
                  className="min-w-[160px] flex-1 rounded border border-border-stone bg-surface px-2 py-1 text-xs font-semibold text-ink focus:border-ink focus:outline-none"
                />
                <select
                  aria-label={`Scope item ${index + 1} status`}
                  value={scope.status}
                  onChange={(e) =>
                    updateScope(index, { status: e.target.value as ItemStatus })
                  }
                  className="rounded border border-border-stone bg-surface px-2 py-1 text-xs font-medium text-ink focus:border-ink focus:outline-none"
                >
                  {STATUS_OPTIONS.map((status) => (
                    <option key={status} value={status}>
                      {status}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => removeScope(index)}
                  aria-label={`Remove scope item "${scope.label}"`}
                  className="rounded p-1 text-ink-subtle hover:bg-missing-bg hover:text-missing"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
              <textarea
                rows={2}
                aria-label={`Scope item ${index + 1} value`}
                value={scope.value}
                onChange={(e) => updateScope(index, { value: e.target.value })}
                onBlur={() => {
                  if (!scope.value.trim()) {
                    updateScope(index, {
                      value: TO_BE_CONFIRMED,
                      status: 'Missing',
                    });
                  }
                }}
                placeholder={TO_BE_CONFIRMED}
                className={`w-full resize-y rounded border bg-surface px-2 py-1.5 text-xs leading-relaxed text-ink focus:border-ink focus:outline-none ${
                  isUnresolved(scope.value)
                    ? 'border-missing/50 font-medium text-missing'
                    : 'border-border-stone'
                }`}
              />
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
