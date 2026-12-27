import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  GitCompare,
  MessageSquarePlus,
  MinusCircle,
  PlusCircle,
} from 'lucide-react';
import {
  diffBriefRevisions,
  type BriefRevisionSnapshot,
} from '@briefready/analyzer';

interface BriefDiffPanelProps {
  revisions: BriefRevisionSnapshot[];
  onOpenReplyDrawer: () => void;
}

export function BriefDiffPanel({
  revisions,
  onOpenReplyDrawer,
}: BriefDiffPanelProps) {
  const [fromVersion, setFromVersion] = useState<string>(
    revisions[0]?.version ?? 'v1',
  );
  const [toVersion, setToVersion] = useState<string>(
    revisions[revisions.length - 1]?.version ?? 'v1',
  );

  useEffect(() => {
    if (revisions.length === 0) return;
    if (!revisions.some((r) => r.version === fromVersion)) {
      setFromVersion(revisions[0]!.version);
    }
    const latest = revisions[revisions.length - 1]!.version;
    if (!revisions.some((r) => r.version === toVersion) || toVersion === fromVersion) {
      setToVersion(latest);
    }
  }, [revisions, fromVersion, toVersion]);

  const fromSnap = revisions.find((r) => r.version === fromVersion) ?? revisions[0];
  const toSnap =
    revisions.find((r) => r.version === toVersion) ??
    revisions[revisions.length - 1];

  const diff = useMemo(() => {
    if (!fromSnap || !toSnap) return null;
    return diffBriefRevisions(fromSnap, toSnap);
  }, [fromSnap, toSnap]);

  if (revisions.length < 2) {
    return (
      <div
        data-testid="brief-diff-empty"
        className="rounded-lg border border-dashed border-border-strong p-8 text-center"
      >
        <GitCompare className="mx-auto mb-2 h-6 w-6 text-ink-subtle" />
        <p className="text-sm font-semibold text-ink">
          No second revision to compare yet
        </p>
        <p className="mt-1 text-xs text-ink-muted">
          Re-ingest a client reply (or run a second extraction) to create{' '}
          <span className="font-mono font-semibold">v2</span> and inspect status
          flips, added/removed claims, and silent scope drift.
        </p>
        <button
          type="button"
          onClick={onOpenReplyDrawer}
          className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-brand px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-brand-hover"
        >
          <MessageSquarePlus className="h-3.5 w-3.5" aria-hidden="true" />
          Simulate Client Reply
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-5" data-testid="brief-diff-panel">
      {/* Revision Picker */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-stone pb-3">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="inline-flex items-center gap-1 font-semibold uppercase tracking-wider text-ink-subtle">
            <GitCompare className="h-3.5 w-3.5" aria-hidden="true" />
            Compare
          </span>
          <select
            aria-label="Base revision"
            value={fromSnap?.version ?? ''}
            onChange={(e) => setFromVersion(e.target.value)}
            className="rounded-md border border-border-strong bg-surface px-2 py-1 font-mono text-xs text-ink focus:border-brand focus:outline-none"
          >
            {revisions.map((rev) => (
              <option key={rev.version} value={rev.version}>
                {rev.version} — {rev.label} ({rev.readinessScore}/100)
              </option>
            ))}
          </select>
          <ArrowRight className="h-3.5 w-3.5 text-ink-subtle" aria-hidden="true" />
          <select
            aria-label="Target revision"
            value={toSnap?.version ?? ''}
            onChange={(e) => setToVersion(e.target.value)}
            className="rounded-md border border-border-strong bg-surface px-2 py-1 font-mono text-xs text-ink focus:border-brand focus:outline-none"
          >
            {revisions.map((rev) => (
              <option key={rev.version} value={rev.version}>
                {rev.version} — {rev.label} ({rev.readinessScore}/100)
              </option>
            ))}
          </select>
        </div>

        {diff && (
          <span
            data-testid="diff-readiness-delta"
            className={`rounded-full px-2.5 py-0.5 font-mono text-[11px] font-semibold ${
              diff.readinessDelta > 0
                ? 'bg-confirmed-bg text-confirmed'
                : diff.readinessDelta < 0
                  ? 'bg-missing-bg text-missing'
                  : 'bg-well text-ink-muted'
            }`}
          >
            Readiness: {diff.readinessBefore} → {diff.readinessAfter} (
            {diff.readinessDelta >= 0
              ? `+${diff.readinessDelta}`
              : diff.readinessDelta}
            )
          </span>
        )}
      </div>

      {diff && (
        <>
          {/* Summary chips */}
          <div className="flex flex-wrap gap-2 text-[11px] font-semibold">
            <span className="rounded-md border border-confirmed-border/70 bg-confirmed-bg px-2.5 py-1 text-confirmed">
              Status flips: {diff.statusFlips.length}
            </span>
            <span className="rounded-md border border-border-strong bg-well px-2.5 py-1 text-ink">
              Added: {diff.addedItems.length}
            </span>
            <span className="rounded-md border border-missing-border/70 bg-missing-bg px-2.5 py-1 text-missing">
              Removed: {diff.removedItems.length}
            </span>
            <span className="rounded-md border border-unclear-border/70 bg-unclear-bg px-2.5 py-1 text-unclear">
              Silent scope drift: {diff.silentScopeDrift.length}
            </span>
          </div>

          {/* Silent Scope Drift */}
          {diff.silentScopeDrift.length > 0 && (
            <section className="space-y-2" data-testid="diff-scope-drift">
              <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-unclear">
                <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                Silent Scope Drift ({diff.silentScopeDrift.length})
              </h3>
              <ul className="space-y-2">
                {diff.silentScopeDrift.map((entry) => (
                  <li
                    key={`drift-${entry.key}`}
                    className="rounded-lg border border-unclear-border bg-unclear-bg/50 p-3.5 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-unclear">
                        {entry.label}
                      </span>
                      <span className="rounded bg-surface px-1.5 py-0.5 font-mono text-[10px] text-unclear">
                        {entry.kind}
                      </span>
                    </div>
                    <p className="mt-1 text-ink-muted">{entry.reason}</p>
                    {entry.beforeQuote && (
                      <p className="mt-1 font-mono text-[11px] text-ink-subtle line-through">
                        {entry.beforeQuote}
                      </p>
                    )}
                    <p className="mt-1 font-mono text-[11px] font-medium text-ink">
                      &ldquo;{entry.afterQuote}&rdquo;
                    </p>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Status Flips */}
          {diff.statusFlips.length > 0 && (
            <section className="space-y-2" data-testid="diff-status-flips">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-confirmed">
                Status Flips ({diff.statusFlips.length})
              </h3>
              <ul className="space-y-2">
                {diff.statusFlips.map((flip) => (
                  <li
                    key={`flip-${flip.key}`}
                    className="rounded-lg border border-confirmed-border/70 bg-confirmed-bg/40 p-3.5 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-ink">
                        {flip.label}
                      </span>
                      <span className="font-mono text-[11px] font-semibold text-confirmed">
                        {flip.fromStatus} → {flip.toStatus}
                      </span>
                    </div>
                    {flip.afterQuote && (
                      <p className="mt-1.5 font-mono text-[11px] text-ink">
                        &ldquo;{flip.afterQuote}&rdquo;
                        {flip.afterStartOffset !== null && (
                          <span className="ml-2 text-ink-subtle">
                            [{flip.afterStartOffset}, {flip.afterEndOffset})
                          </span>
                        )}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Added Claims */}
          {diff.addedItems.length > 0 && (
            <section className="space-y-2" data-testid="diff-added-items">
              <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-ink-subtle">
                <PlusCircle className="h-3.5 w-3.5 text-confirmed" aria-hidden="true" />
                Added Claims ({diff.addedItems.length})
              </h3>
              <ul className="space-y-1.5">
                {diff.addedItems.map((item) => (
                  <li
                    key={`add-${item.id}`}
                    className="rounded-lg border border-border-stone bg-surface p-3 text-xs"
                  >
                    <span className="font-semibold text-ink">{item.label}</span>
                    <span className="ml-2 font-mono text-[10.5px] text-ink-subtle">
                      [{item.status} · {item.category}]
                    </span>
                    {item.quote && (
                      <p className="mt-1 font-mono text-[11px] text-ink-muted">
                        &ldquo;{item.quote}&rdquo;
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Removed Claims */}
          {diff.removedItems.length > 0 && (
            <section className="space-y-2" data-testid="diff-removed-items">
              <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-missing">
                <MinusCircle className="h-3.5 w-3.5" aria-hidden="true" />
                Removed Claims ({diff.removedItems.length})
              </h3>
              <ul className="space-y-1.5">
                {diff.removedItems.map((item) => (
                  <li
                    key={`rem-${item.id}`}
                    className="rounded-lg border border-missing-border bg-missing-bg/40 p-3 text-xs"
                  >
                    <span className="font-semibold text-missing">
                      {item.label}
                    </span>
                    {item.quote && (
                      <p className="mt-1 font-mono text-[11px] text-missing line-through">
                        &ldquo;{item.quote}&rdquo;
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {diff.statusFlips.length === 0 &&
            diff.addedItems.length === 0 &&
            diff.removedItems.length === 0 &&
            diff.silentScopeDrift.length === 0 && (
              <div className="rounded-lg border border-dashed border-border-strong p-6 text-center text-xs text-ink-muted">
                No differences detected between{' '}
                <span className="font-mono font-semibold">{diff.fromVersion}</span>{' '}
                and{' '}
                <span className="font-mono font-semibold">{diff.toVersion}</span>.
              </div>
            )}
        </>
      )}
    </div>
  );
}
