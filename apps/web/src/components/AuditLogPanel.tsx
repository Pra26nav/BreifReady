import {
  History,
  CheckCircle2,
  AlertTriangle,
  ShieldCheck,
  Sliders,
  Copy,
  Check,
} from 'lucide-react';
import { useState } from 'react';
import type { AuditEntry, ReviewPayload } from '@briefready/analyzer';

interface AuditLogPanelProps {
  entries: AuditEntry[];
  payload: ReviewPayload;
  onCopyJson: () => void;
}

export function AuditLogPanel({
  entries,
  payload,
  onCopyJson,
}: AuditLogPanelProps) {
  const [showJson, setShowJson] = useState(false);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-stone pb-3">
        <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-ink-subtle">
          <History className="h-3.5 w-3.5" aria-hidden="true" />
          Audit Log ({entries.length})
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowJson((v) => !v)}
            className="rounded-md border border-border-stone bg-well px-2.5 py-1 font-mono text-[11px] font-medium text-ink hover:border-border-strong"
          >
            {showJson ? 'Hide raw JSON' : 'Inspect raw JSON'}
          </button>
          <button
            type="button"
            onClick={onCopyJson}
            className="inline-flex items-center gap-1.5 rounded-md border border-border-strong bg-surface px-2.5 py-1 text-xs font-medium text-ink hover:bg-well"
          >
            <Copy className="h-3 w-3" aria-hidden="true" />
            Copy JSON
          </button>
        </div>
      </div>

      {/* Model & Anti-Hallucination Guard Metadata */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border-stone bg-well px-3.5 py-2.5 font-mono text-[11px] text-ink-muted">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="font-semibold text-ink">
            {payload.modelUsage.provider} / {payload.modelUsage.model}
          </span>
          <span>mode: {payload.modelUsage.mode}</span>
          <span>{payload.modelUsage.latencyMs.toFixed(1)} ms</span>
          <span>{payload.modelUsage.totalTokens ?? 0} tok</span>
        </div>
        <span className="inline-flex items-center gap-1 font-semibold text-confirmed">
          <Check className="h-3 w-3" aria-hidden="true" />
          {payload.verification.validCount}/{payload.verification.checkedCount}{' '}
          quotes exact
        </span>
      </div>

      {showJson && (
        <pre className="max-h-72 overflow-auto rounded-lg border border-border-stone bg-well p-3.5 font-mono text-[11.5px] leading-relaxed text-ink">
          {JSON.stringify(payload, null, 2)}
        </pre>
      )}

      {entries.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border-strong p-8 text-center text-sm text-ink-subtle">
          No audit entries yet.
        </div>
      ) : (
        <ol className="space-y-3">
          {[...entries].reverse().map((entry) => {
            const isReply = entry.source === 'client_reply';
            const isPreset = entry.source === 'preset_change';
            const time = new Date(entry.timestamp).toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
              second: '2-digit',
            });

            return (
              <li
                key={entry.id}
                className="rounded-lg border border-border-stone bg-surface p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span
                    className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                      isReply
                        ? 'border-confirmed-border/70 bg-confirmed-bg text-confirmed'
                        : isPreset
                          ? 'border-border-strong bg-well text-ink'
                          : 'border-border-stone bg-well text-ink-muted'
                    }`}
                  >
                    {isReply ? (
                      <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                    ) : isPreset ? (
                      <Sliders className="h-3 w-3" aria-hidden="true" />
                    ) : (
                      <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                    )}
                    {entry.label}
                  </span>
                  <span className="font-mono text-[11px] text-ink-subtle">
                    {time}
                  </span>
                </div>

                <p className="mt-2 text-[13px] font-medium text-ink">
                  {entry.summary}
                </p>

                <div className="mt-2 flex flex-wrap gap-2 text-[11px]">
                  {entry.flippedToConfirmedCount > 0 && (
                    <span className="rounded bg-confirmed-bg px-2 py-0.5 font-medium text-confirmed">
                      +{entry.flippedToConfirmedCount} flipped to Confirmed
                    </span>
                  )}
                  {entry.newVagueFlagsCount > 0 && (
                    <span className="inline-flex items-center gap-1 rounded bg-unclear-bg px-2 py-0.5 font-medium text-unclear">
                      <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                      {entry.newVagueFlagsCount} new vague flag
                      {entry.newVagueFlagsCount === 1 ? '' : 's'}
                    </span>
                  )}
                  <span className="rounded bg-well px-2 py-0.5 font-medium text-ink-muted">
                    {entry.remainingMissingCount} missing remaining
                  </span>
                  {entry.preservedManualEditsCount > 0 && (
                    <span className="rounded bg-brand-soft px-2 py-0.5 font-semibold text-brand">
                      {entry.preservedManualEditsCount} manual edit
                      {entry.preservedManualEditsCount === 1 ? '' : 's'} preserved
                    </span>
                  )}
                </div>

                {entry.details.length > 0 && (
                  <ul className="mt-2.5 list-disc space-y-1 pl-5 text-xs text-ink-muted">
                    {entry.details.map((detail, idx) => (
                      <li key={idx}>{detail}</li>
                    ))}
                  </ul>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
