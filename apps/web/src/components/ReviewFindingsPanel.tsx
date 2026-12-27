import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  CircleDashed,
  Flag,
  HelpCircle,
  LocateFixed,
  MessageSquare,
  ShieldAlert,
} from 'lucide-react';
import {
  computeBriefScores,
  verifyQuoteSubstring,
  type ExtractedItem,
  type ItemStatus,
  type RejectedClaim,
  type VagueFlag,
} from '@briefready/analyzer';

export type FindingsStatusFilter = 'all' | ItemStatus | 'vague' | 'rejected';

interface ReviewFindingsPanelProps {
  rawText: string;
  confirmedItems: ExtractedItem[];
  unclearItems: ExtractedItem[];
  missingItems: ExtractedItem[];
  vagueFlags: VagueFlag[];
  rejectedClaims?: RejectedClaim[];
  hallucinationsCaught?: number;
  selectedKey: string | null;
  statusFilter: FindingsStatusFilter;
  onStatusFilterChange: (next: FindingsStatusFilter) => void;
  onSelectItem: (item: ExtractedItem) => void;
  onSelectFlag: (index: number, flag: VagueFlag) => void;
  onAskClient: () => void;
}

const CATEGORY_DISPLAY: Record<ExtractedItem['category'], string> = {
  deliverable: 'Deliverables',
  feature: 'Core Scope',
  constraint: 'Constraint',
  date: 'Timeline',
  responsibility: 'Ownership',
};

function StatusBadge({ status }: { status: ItemStatus }) {
  if (status === 'Confirmed') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-confirmed-border/70 bg-confirmed-bg px-2 py-0.5 text-[11px] font-semibold text-confirmed">
        <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
        Confirmed
      </span>
    );
  }
  if (status === 'Unclear') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-unclear-border/70 bg-unclear-bg px-2 py-0.5 text-[11px] font-semibold text-unclear">
        <HelpCircle className="h-3 w-3" aria-hidden="true" />
        Unclear
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-missing-border/70 bg-missing-bg px-2 py-0.5 text-[11px] font-semibold text-missing">
      <CircleDashed className="h-3 w-3" aria-hidden="true" />
      Missing
    </span>
  );
}

/**
 * Derives a concise, human-scannable headline from an extracted item without
 * inventing claims (always grounded directly in `item.label` and `item.quote`).
 */
function buildCardHeadline(item: ExtractedItem): string {
  if (item.status === 'Missing') {
    return item.label;
  }
  const cleanQuote = item.quote.replace(/\s+/g, ' ').trim();
  if (cleanQuote.length <= 72) {
    return cleanQuote.replace(/\.$/, '');
  }
  return `${cleanQuote.slice(0, 69).trimEnd()}…`;
}

export function ReviewFindingsPanel({
  rawText,
  confirmedItems,
  unclearItems,
  missingItems,
  vagueFlags,
  rejectedClaims = [],
  hallucinationsCaught,
  selectedKey,
  statusFilter,
  onStatusFilterChange,
  onSelectItem,
  onSelectFlag,
  onAskClient,
}: ReviewFindingsPanelProps) {
  const [expandedScores, setExpandedScores] = useState(false);
  const cardRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const caughtCount = hallucinationsCaught ?? rejectedClaims.length;

  useEffect(() => {
    if (!selectedKey) return;
    const node = cardRefs.current[selectedKey];
    if (!node) return;
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    node.scrollIntoView({
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
      block: 'nearest',
    });
  }, [selectedKey]);

  const allItems = useMemo(
    () => [...confirmedItems, ...unclearItems, ...missingItems],
    [confirmedItems, unclearItems, missingItems],
  );

  const scores = useMemo(
    () => computeBriefScores(allItems, vagueFlags, rawText),
    [allItems, vagueFlags, rawText],
  );

  const visibleItems = useMemo(() => {
    if (statusFilter === 'vague' || statusFilter === 'rejected') return [];
    if (statusFilter === 'all') return allItems;
    return allItems.filter((item) => item.status === statusFilter);
  }, [allItems, statusFilter]);

  const showVague = statusFilter === 'all' || statusFilter === 'vague';
  const showRejected =
    (statusFilter === 'all' || statusFilter === 'rejected') &&
    rejectedClaims.length > 0;

  return (
    <div className="space-y-4">
      {/* Stitch-styled Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div
          className="flex flex-wrap items-center gap-1.5"
          role="group"
          aria-label="Filter findings by status"
        >
          {(
            [
              { id: 'all', label: `All (${allItems.length + vagueFlags.length})` },
              { id: 'Confirmed', label: `Confirmed (${confirmedItems.length})` },
              { id: 'Unclear', label: `Unclear (${unclearItems.length})` },
              { id: 'Missing', label: `Missing (${missingItems.length})` },
              ...(rejectedClaims.length > 0
                ? ([
                    {
                      id: 'rejected',
                      label: `Rejected (${rejectedClaims.length})`,
                    },
                  ] as const)
                : []),
            ] as const
          ).map((btn) => {
            const active = statusFilter === btn.id;
            const isRejectedBtn = btn.id === 'rejected';
            return (
              <button
                key={btn.id}
                type="button"
                aria-pressed={active}
                onClick={() => onStatusFilterChange(btn.id)}
                className={`rounded-md border px-2.5 py-1 text-xs font-semibold transition-colors ${
                  active
                    ? isRejectedBtn
                      ? 'border-missing bg-missing text-white'
                      : 'border-brand bg-brand text-white'
                    : isRejectedBtn
                      ? 'border-missing-border bg-missing-bg text-missing hover:border-missing'
                      : 'border-border-stone bg-surface text-ink-muted hover:border-border-strong hover:text-ink'
                }`}
              >
                {btn.label}
              </button>
            );
          })}
          <span
            data-testid="hallucinations-caught-counter"
            className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 font-mono text-[11px] font-semibold ${
              caughtCount > 0
                ? 'border-missing-border bg-missing-bg text-missing'
                : 'border-border-stone bg-well text-ink-muted'
            }`}
          >
            <ShieldAlert className="h-3 w-3" aria-hidden="true" />
            hallucinationsCaught: {caughtCount}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-pressed={expandedScores}
            onClick={() => setExpandedScores((v) => !v)}
            className="hidden rounded-md border border-border-stone bg-well px-2 py-1 font-mono text-[11px] font-medium text-ink-muted hover:border-border-strong hover:text-ink sm:inline-flex"
            title="Toggle confidence & ambiguity score bars on every card"
          >
            {expandedScores ? 'Hide scores' : 'Show scores'}
          </button>
          <button
            type="button"
            aria-pressed={statusFilter === 'vague'}
            onClick={() =>
              onStatusFilterChange(statusFilter === 'vague' ? 'all' : 'vague')
            }
            className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-semibold transition-colors ${
              statusFilter === 'vague'
                ? 'border-unclear bg-unclear text-white'
                : 'border-unclear-border/70 bg-well text-unclear hover:bg-unclear-bg'
            }`}
          >
            <Flag className="h-3 w-3" aria-hidden="true" />
            Vague terms only ({vagueFlags.length})
          </button>
        </div>
      </div>

      {/* Extracted Item Cards */}
      {visibleItems.length > 0 && (
        <div className="space-y-3">
          {visibleItems.map((item) => {
            const isSelected = selectedKey === item.id;
            const hasQuote =
              item.status !== 'Missing' && item.startOffset !== null;
            const verified = hasQuote
              ? verifyQuoteSubstring(
                  rawText,
                  item.quote,
                  item.startOffset,
                  item.endOffset,
                ).ok
              : true;
            const score = scores.byItemId[item.id];
            const resolvedFromReply = item.rationale.includes('Client Reply');

            return (
              <div
                key={item.id}
                ref={(el) => {
                  cardRefs.current[item.id] = el;
                }}
                className={`rounded-lg border bg-surface p-4 transition-colors ${
                  isSelected
                    ? item.status === 'Confirmed'
                      ? 'border-confirmed-border ring-2 ring-confirmed-bg'
                      : item.status === 'Unclear'
                        ? 'border-unclear-border ring-2 ring-unclear-bg'
                        : 'border-missing-border ring-2 ring-missing-bg'
                    : 'border-border-stone hover:border-border-strong'
                }`}
              >
                {/* Status + Category + Exact Offset Row */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onSelectItem(item)}
                      className="rounded-full transition-opacity hover:opacity-85"
                      title={
                        hasQuote
                          ? `Click to highlight span [${item.startOffset}, ${item.endOffset}) in source`
                          : 'Missing item — no source span to highlight'
                      }
                    >
                      <StatusBadge status={item.status} />
                    </button>
                    <span className="font-mono text-[11px] font-medium text-ink-subtle">
                      {CATEGORY_DISPLAY[item.category]}
                    </span>
                    {hasQuote && (
                      <button
                        type="button"
                        onClick={() => onSelectItem(item)}
                        data-testid={`offset-badge-${item.id}`}
                        className="rounded bg-well px-1.5 py-0.5 font-mono text-[10.5px] font-medium text-ink-subtle hover:bg-brand-soft hover:text-brand"
                        title="Click to scroll to and pulse this exact substring in the left pane"
                      >
                        [{item.startOffset}, {item.endOffset})
                      </button>
                    )}
                    {resolvedFromReply && (
                      <span className="rounded-full border border-confirmed-border/60 bg-brand-soft px-2 py-0.5 text-[10px] font-semibold text-confirmed">
                        Resolved by reply
                      </span>
                    )}
                  </div>
                  {score && (
                    <span
                      className="font-mono text-[11px] text-ink-subtle"
                      title={score.reasons.join(' ')}
                    >
                      conf {score.confidence}% · amb {score.ambiguity}%
                    </span>
                  )}
                </div>

                {/* Title & Rationale */}
                <h3
                  onClick={() => onSelectItem(item)}
                  className="mt-2.5 cursor-pointer text-[15px] font-semibold leading-snug text-ink hover:text-brand"
                >
                  {buildCardHeadline(item)}
                </h3>
                <p className="mt-1 text-[13px] leading-relaxed text-ink-muted">
                  {item.rationale}
                </p>

                {/* Optional Confidence Bar */}
                {expandedScores && score && (
                  <div className="mt-2.5 flex flex-wrap items-center gap-3 rounded-md bg-well/70 px-2.5 py-1.5 text-[11px]">
                    <span className="font-medium text-ink">
                      Grounding: {score.level}
                    </span>
                    <span
                      className="inline-block h-1.5 w-24 overflow-hidden rounded-full bg-border-stone"
                      role="progressbar"
                      aria-valuenow={score.confidence}
                      aria-valuemin={0}
                      aria-valuemax={100}
                    >
                      <span
                        className={`block h-full ${
                          score.level === 'high'
                            ? 'bg-confirmed'
                            : score.level === 'medium'
                              ? 'bg-unclear'
                              : 'bg-missing'
                        }`}
                        style={{ width: `${score.confidence}%` }}
                      />
                    </span>
                    <span className="text-ink-muted">
                      {score.reasons.join(' ')}
                    </span>
                  </div>
                )}

                {/* Quote Well + Jump to Quote CTA */}
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2.5 rounded-md border border-border-stone bg-well px-3 py-2">
                  {hasQuote ? (
                    <>
                      <span className="min-w-0 flex-1 break-words font-mono text-[12px] leading-relaxed text-ink">
                        &ldquo;{item.quote}&rdquo;
                        {!verified && (
                          <span className="ml-2 text-missing">
                            (span mismatch)
                          </span>
                        )}
                      </span>
                      <button
                        type="button"
                        onClick={() => onSelectItem(item)}
                        className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-border-strong bg-surface px-2.5 py-1 text-[11px] font-semibold text-ink hover:border-brand hover:bg-brand-soft hover:text-brand"
                      >
                        <LocateFixed className="h-3.5 w-3.5" aria-hidden="true" />
                        Jump to Quote
                      </button>
                    </>
                  ) : (
                    <>
                      <span className="min-w-0 flex-1 font-mono text-[12px] font-medium text-missing">
                        To be confirmed — no verbatim quote in source request
                      </span>
                      <button
                        type="button"
                        onClick={onAskClient}
                        className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-missing-border bg-surface px-2.5 py-1 text-[11px] font-semibold text-missing hover:bg-missing-bg"
                      >
                        <MessageSquare className="h-3 w-3" aria-hidden="true" />
                        Ask Client
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Vague Term Cards */}
      {showVague && vagueFlags.length > 0 && (
        <div className="space-y-3">
          {statusFilter === 'all' && (
            <h3 className="pt-2 font-mono text-[11px] font-semibold uppercase tracking-wider text-ink-subtle">
              Flagged Vague Terms ({vagueFlags.length})
            </h3>
          )}
          {vagueFlags.map((flag, index) => {
            const key = `${flag.term}:${flag.startOffset}:${flag.endOffset}`;
            const isSelected = selectedKey === key;

            return (
              <div
                key={key}
                ref={(el) => {
                  cardRefs.current[key] = el;
                }}
                className={`rounded-lg border bg-surface p-4 transition-colors ${
                  isSelected
                    ? 'border-unclear-border ring-2 ring-unclear-bg'
                    : 'border-border-stone hover:border-border-strong'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onSelectFlag(index, flag)}
                      className="inline-flex items-center gap-1 rounded-full border border-unclear-border/80 bg-unclear-bg px-2 py-0.5 text-[11px] font-semibold text-unclear hover:opacity-85"
                      title="Click to scroll to and pulse this vague term in the left pane"
                    >
                      <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                      Vague term
                    </button>
                    <span className="font-mono text-[11px] font-medium text-ink-subtle">
                      Lexicon · &ldquo;{flag.term}&rdquo;
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSelectFlag(index, flag)}
                    className="rounded bg-well px-1.5 py-0.5 font-mono text-[11px] text-ink-subtle hover:bg-unclear-bg hover:text-unclear"
                  >
                    [{flag.startOffset}, {flag.endOffset})
                  </button>
                </div>

                <h3
                  onClick={() => onSelectFlag(index, flag)}
                  className="mt-2.5 cursor-pointer text-[15px] font-semibold text-ink hover:text-unclear"
                >
                  Ambiguous qualifier: &ldquo;{flag.quote}&rdquo;
                </h3>
                <p className="mt-1 text-[13px] leading-relaxed text-ink-muted">
                  {flag.whyRisky}
                </p>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2.5 rounded-md border border-border-stone bg-well px-3 py-2">
                  <span className="font-mono text-[12px] text-ink">
                    &ldquo;{flag.quote}&rdquo;
                  </span>
                  <button
                    type="button"
                    onClick={() => onSelectFlag(index, flag)}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-border-strong bg-surface px-2.5 py-1 text-[11px] font-semibold text-ink hover:border-unclear hover:bg-unclear-bg hover:text-unclear"
                  >
                    <LocateFixed className="h-3.5 w-3.5" aria-hidden="true" />
                    Jump to Quote
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Rejected / Unverified Claims */}
      {showRejected && (
        <div className="space-y-3" data-testid="rejected-claims-section">
          {statusFilter === 'all' && (
            <h3 className="pt-2 font-mono text-[11px] font-semibold uppercase tracking-wider text-missing">
              Rejected Claims ({rejectedClaims.length})
            </h3>
          )}
          {rejectedClaims.map((claim) => (
            <div
              key={`rejected-${claim.itemId}`}
              className="rounded-lg border border-missing-border bg-missing-bg/50 p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full border border-missing-border bg-missing-bg px-2 py-0.5 text-[11px] font-semibold text-missing">
                    <ShieldAlert className="h-3 w-3" aria-hidden="true" />
                    Rejected
                  </span>
                  <span className="font-mono text-[11px] font-medium text-missing">
                    {claim.label}
                  </span>
                </div>
                <span className="font-mono text-[11px] text-missing">
                  {claim.itemId}
                </span>
              </div>
              <p className="mt-2 font-mono text-[12px] font-semibold text-missing">
                Failed quote: &ldquo;{claim.quote}&rdquo;
              </p>
              <p className="mt-1 text-[13px] leading-relaxed text-missing">
                {claim.reason}
              </p>
            </div>
          ))}
        </div>
      )}

      {visibleItems.length === 0 &&
        (!showVague || vagueFlags.length === 0) &&
        !showRejected && (
          <div className="rounded-lg border border-dashed border-border-strong p-8 text-center text-sm text-ink-subtle">
            No findings match this filter.
          </div>
        )}
    </div>
  );
}
