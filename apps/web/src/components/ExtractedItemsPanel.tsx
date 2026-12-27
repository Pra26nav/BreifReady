import { useMemo, useState } from 'react';
import { CheckCircle2, CircleDashed, HelpCircle } from 'lucide-react';
import {
  verifyQuoteSubstring,
  type ExtractedItem,
  type ItemCategory,
  type ItemStatus,
} from '@briefready/analyzer';

interface ExtractedItemsPanelProps {
  rawText: string;
  items: ExtractedItem[];
  selectedId: string | null;
  onSelect: (item: ExtractedItem) => void;
}

const CATEGORIES: Array<'all' | ItemCategory> = [
  'all',
  'deliverable',
  'feature',
  'constraint',
  'date',
  'responsibility',
];

const STATUSES: Array<'all' | ItemStatus> = [
  'all',
  'Confirmed',
  'Unclear',
  'Missing',
];

function StatusBadge({ status }: { status: ItemStatus }) {
  if (status === 'Confirmed') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-confirmed-bg px-2 py-0.5 text-[11px] font-medium text-confirmed">
        <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
        Confirmed
      </span>
    );
  }
  if (status === 'Unclear') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-unclear-bg px-2 py-0.5 text-[11px] font-medium text-unclear">
        <HelpCircle className="h-3 w-3" aria-hidden="true" />
        Unclear
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-missing-bg px-2 py-0.5 text-[11px] font-medium text-missing">
      <CircleDashed className="h-3 w-3" aria-hidden="true" />
      Missing
    </span>
  );
}

export function ExtractedItemsPanel({
  rawText,
  items,
  selectedId,
  onSelect,
}: ExtractedItemsPanelProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | ItemStatus>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | ItemCategory>('all');

  const filtered = useMemo(() => {
    return items.filter((item) => {
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
      return true;
    });
  }, [items, statusFilter, categoryFilter]);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2.5 border-b border-border-stone pb-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {STATUSES.map((status) => {
            const count =
              status === 'all'
                ? items.length
                : items.filter((i) => i.status === status).length;
            const active = statusFilter === status;
            return (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={`rounded-full border px-2.5 py-1 text-xs font-medium transition-colors ${
                  active
                    ? 'border-ink bg-ink text-white'
                    : 'border-border-stone bg-surface text-ink-muted hover:border-border-strong hover:text-ink'
                }`}
              >
                {status === 'all' ? 'All statuses' : status} ({count})
              </button>
            );
          })}
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {CATEGORIES.map((category) => {
            const active = categoryFilter === category;
            return (
              <button
                key={category}
                type="button"
                onClick={() => setCategoryFilter(category)}
                className={`rounded-md px-2 py-0.5 text-[11px] font-medium capitalize transition-colors ${
                  active
                    ? 'bg-paper text-ink ring-1 ring-border-strong'
                    : 'text-ink-subtle hover:bg-paper/60 hover:text-ink'
                }`}
              >
                {category === 'all' ? 'All categories' : category}
              </button>
            );
          })}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border-strong p-8 text-center text-sm text-ink-subtle">
          No items match the current filters.
        </div>
      ) : (
        <div className="space-y-2.5">
          {filtered.map((item) => {
            const isSelected = selectedId === item.id;
            const hasQuote = item.status !== 'Missing' && item.startOffset !== null;
            const verified = hasQuote
              ? verifyQuoteSubstring(
                  rawText,
                  item.quote,
                  item.startOffset,
                  item.endOffset,
                ).ok
              : true;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelect(item)}
                className={`w-full rounded-lg border p-3.5 text-left transition-colors ${
                  isSelected
                    ? 'border-ink bg-paper/70'
                    : 'border-border-stone bg-surface hover:border-border-strong hover:bg-paper/35'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge status={item.status} />
                    <span className="rounded bg-paper px-1.5 py-0.5 text-[11px] font-medium capitalize text-ink-muted">
                      {item.category}
                    </span>
                    <span className="text-[13px] font-semibold text-ink">
                      {item.label}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 font-mono text-[11px] text-ink-subtle">
                    <span>{item.id}</span>
                    {hasQuote && (
                      <span>
                        [{item.startOffset}, {item.endOffset})
                      </span>
                    )}
                  </div>
                </div>

                {hasQuote ? (
                  <blockquote className="mt-2.5 border-l-2 border-border-strong pl-3 text-[13px] italic text-ink">
                    {item.quote}
                    {verified && (
                      <span className="ml-2 not-italic font-mono text-[10px] text-confirmed">
                        ✓ substring
                      </span>
                    )}
                  </blockquote>
                ) : (
                  <p className="mt-2 text-xs font-medium text-missing">
                    No verbatim quote — expected slot not found in input.
                  </p>
                )}

                <p className="mt-2 text-xs leading-relaxed text-ink-muted">
                  {item.rationale}
                </p>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
