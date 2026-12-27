import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import { verifyQuoteSubstring, type VagueFlag } from '@briefready/analyzer';

interface VagueFlagsPanelProps {
  rawText: string;
  flags: VagueFlag[];
  selectedKey: string | null;
  onSelect: (index: number, flag: VagueFlag) => void;
}

export function VagueFlagsPanel({
  rawText,
  flags,
  selectedKey,
  onSelect,
}: VagueFlagsPanelProps) {
  if (flags.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-border-strong p-8 text-center">
        <CheckCircle2 className="mx-auto mb-2 h-6 w-6 text-confirmed" />
        <p className="text-sm font-medium text-ink">No vague lexicon terms flagged</p>
        <p className="mt-1 text-xs text-ink-subtle">
          None of the tracked ambiguous words (modern, simple, ASAP, quickly, clean, scalable, user-friendly) appeared in this input.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {flags.map((flag, index) => {
        const key = `${flag.term}:${flag.startOffset}:${flag.endOffset}`;
        const isSelected = selectedKey === key;
        const verified = verifyQuoteSubstring(
          rawText,
          flag.quote,
          flag.startOffset,
          flag.endOffset,
        ).ok;

        return (
          <button
            key={key}
            type="button"
            onClick={() => onSelect(index, flag)}
            className={`w-full rounded-lg border p-4 text-left transition-colors ${
              isSelected
                ? 'border-unclear bg-unclear-bg/50'
                : 'border-border-stone bg-surface hover:border-border-strong hover:bg-paper/40'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-md bg-unclear-bg px-2 py-0.5 text-xs font-semibold text-unclear">
                  <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                  {flag.term}
                </span>
                <span className="text-xs text-ink-muted">
                  match: <q className="font-medium text-ink">{flag.quote}</q>
                </span>
              </div>
              <div className="flex items-center gap-2 font-mono text-[11px] text-ink-subtle">
                <span>
                  [{flag.startOffset}, {flag.endOffset})
                </span>
                {verified && (
                  <span
                    className="inline-flex items-center gap-0.5 font-sans font-medium text-confirmed"
                    title="Exact substring match confirmed in raw input"
                  >
                    <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                    verified
                  </span>
                )}
              </div>
            </div>
            <p className="mt-2.5 text-[13px] leading-relaxed text-ink-muted">
              {flag.whyRisky}
            </p>
          </button>
        );
      })}
    </div>
  );
}
