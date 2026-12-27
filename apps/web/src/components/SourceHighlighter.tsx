import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Info } from 'lucide-react';
import type { ExtractedItem, VagueFlag } from '@briefready/analyzer';

export interface SelectionTarget {
  kind: 'vague_flag' | 'extracted_item';
  key: string;
  startOffset: number | null;
  endOffset: number | null;
  status?: ExtractedItem['status'];
  label?: string;
  nonce: number;
}

interface SourceHighlighterProps {
  rawText: string;
  vagueFlags: VagueFlag[];
  confirmedItems: ExtractedItem[];
  unclearItems: ExtractedItem[];
  missingItems: ExtractedItem[];
  selection: SelectionTarget | null;
  onSelectFlag: (index: number, flag: VagueFlag) => void;
  onSelectItem: (item: ExtractedItem) => void;
}

/**
 * Renders the unmodified client request (plus appended Client Reply blocks) as
 * clean editorial prose with simultaneous inline highlights:
 * - Soft sage green (`Confirmed`)
 * - Soft warm peach (`Unclear` & flagged vague terms)
 * Clicking any highlighted span syncs selection to the right-hand Findings card.
 */
export function SourceHighlighter({
  rawText,
  vagueFlags,
  confirmedItems,
  unclearItems,
  selection,
  onSelectFlag,
  onSelectItem,
}: SourceHighlighterProps) {
  const activeMarkRef = useRef<HTMLElement | null>(null);
  const [pulseNonce, setPulseNonce] = useState<number | null>(null);

  useEffect(() => {
    if (
      !selection ||
      selection.startOffset === null ||
      selection.endOffset === null
    ) {
      return;
    }

    setPulseNonce(selection.nonce);
    const timer = window.setTimeout(() => {
      setPulseNonce((prev) => (prev === selection.nonce ? null : prev));
    }, 1400);

    if (activeMarkRef.current) {
      const prefersReducedMotion =
        typeof window !== 'undefined' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      activeMarkRef.current.scrollIntoView({
        behavior: prefersReducedMotion ? 'auto' : 'smooth',
        block: 'center',
      });
    }

    return () => window.clearTimeout(timer);
  }, [selection]);

  if (!rawText) {
    return (
      <div className="flex h-64 items-center justify-center rounded-lg border border-dashed border-border-strong p-6 text-center text-sm text-ink-subtle">
        Paste a client request or choose a sample above to inspect quote-anchored highlights.
      </div>
    );
  }

  // Build exact non-overlapping boundaries across confirmed, unclear, and vague spans.
  const boundaries = new Set<number>([0, rawText.length]);
  const validRange = (start: number | null, end: number | null): start is number =>
    start !== null &&
    end !== null &&
    start >= 0 &&
    end <= rawText.length &&
    end > start;

  for (const item of confirmedItems) {
    if (validRange(item.startOffset, item.endOffset)) {
      boundaries.add(item.startOffset);
      boundaries.add(item.endOffset!);
    }
  }
  for (const item of unclearItems) {
    if (validRange(item.startOffset, item.endOffset)) {
      boundaries.add(item.startOffset);
      boundaries.add(item.endOffset!);
    }
  }
  for (const flag of vagueFlags) {
    if (validRange(flag.startOffset, flag.endOffset)) {
      boundaries.add(flag.startOffset);
      boundaries.add(flag.endOffset);
    }
  }

  const sortedPoints = Array.from(boundaries).sort((a, b) => a - b);
  const nodes: ReactNode[] = [];
  let assignedActiveRef = false;

  const isInsideSelection = (start: number, end: number): boolean =>
    selection !== null &&
    selection.startOffset !== null &&
    selection.endOffset !== null &&
    selection.startOffset <= start &&
    selection.endOffset >= end;

  for (let i = 0; i < sortedPoints.length - 1; i++) {
    const start = sortedPoints[i]!;
    const end = sortedPoints[i + 1]!;
    if (end <= start) continue;

    const text = rawText.slice(start, end);

    const flagIdx = vagueFlags.findIndex(
      (f) => f.startOffset <= start && f.endOffset >= end,
    );
    const unclearItem = unclearItems.find(
      (it) =>
        it.startOffset !== null &&
        it.endOffset !== null &&
        it.startOffset <= start &&
        it.endOffset >= end,
    );
    const confirmedItem = confirmedItems.find(
      (it) =>
        it.startOffset !== null &&
        it.endOffset !== null &&
        it.startOffset <= start &&
        it.endOffset >= end,
    );

    const isSelected = isInsideSelection(start, end);

    // Precedence: vague flag > unclear item > confirmed item
    if (flagIdx !== -1) {
      const flag = vagueFlags[flagIdx]!;
      const isSelectedFlag =
        selection?.kind === 'vague_flag' && isSelected;
      const isSelectedParent =
        selection?.kind === 'extracted_item' && isSelected;
      const attachRef = !assignedActiveRef && (isSelectedFlag || isSelectedParent);
      if (attachRef) assignedActiveRef = true;

      const shouldPulse =
        pulseNonce !== null &&
        selection?.nonce === pulseNonce &&
        (isSelectedFlag || isSelectedParent);

      nodes.push(
        <mark
          key={`v-${start}-${end}`}
          id={`span-${start}-${end}`}
          data-span-start={start}
          data-span-end={end}
          data-span-status="vague"
          ref={attachRef ? activeMarkRef : undefined}
          role="button"
          tabIndex={0}
          title={`Vague term "${flag.term}" [${flag.startOffset}, ${flag.endOffset}) — ${flag.whyRisky}`}
          aria-label={`Vague term "${flag.term}" at characters ${flag.startOffset} to ${flag.endOffset}`}
          onClick={() => onSelectFlag(flagIdx, flag)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onSelectFlag(flagIdx, flag);
            }
          }}
          className={`mark-vague cursor-pointer ${
            isSelectedFlag
              ? 'mark-vague-active'
              : isSelectedParent
                ? 'mark-unclear-active'
                : ''
          } ${shouldPulse ? 'mark-pulse' : ''}`}
        >
          {text}
        </mark>,
      );
    } else if (unclearItem) {
      const isSelectedItem =
        selection?.kind === 'extracted_item' &&
        selection.key === unclearItem.id;
      const attachRef = !assignedActiveRef && isSelectedItem;
      if (attachRef) assignedActiveRef = true;
      const shouldPulse =
        pulseNonce !== null &&
        selection?.nonce === pulseNonce &&
        isSelectedItem;

      nodes.push(
        <mark
          key={`u-${start}-${end}`}
          id={`span-${start}-${end}`}
          data-span-start={start}
          data-span-end={end}
          data-span-status="Unclear"
          ref={attachRef ? activeMarkRef : undefined}
          role="button"
          tabIndex={0}
          title={`Unclear · ${unclearItem.label} [${unclearItem.startOffset}, ${unclearItem.endOffset})`}
          aria-label={`Unclear item: ${unclearItem.label}`}
          onClick={() => onSelectItem(unclearItem)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onSelectItem(unclearItem);
            }
          }}
          className={`mark-unclear cursor-pointer ${
            isSelectedItem ? 'mark-unclear-active' : ''
          } ${shouldPulse ? 'mark-pulse' : ''}`}
        >
          {text}
        </mark>,
      );
    } else if (confirmedItem) {
      const isSelectedItem =
        selection?.kind === 'extracted_item' &&
        selection.key === confirmedItem.id;
      const attachRef = !assignedActiveRef && isSelectedItem;
      if (attachRef) assignedActiveRef = true;
      const shouldPulse =
        pulseNonce !== null &&
        selection?.nonce === pulseNonce &&
        isSelectedItem;

      nodes.push(
        <mark
          key={`c-${start}-${end}`}
          id={`span-${start}-${end}`}
          data-span-start={start}
          data-span-end={end}
          data-span-status="Confirmed"
          ref={attachRef ? activeMarkRef : undefined}
          role="button"
          tabIndex={0}
          title={`Confirmed · ${confirmedItem.label} [${confirmedItem.startOffset}, ${confirmedItem.endOffset})`}
          aria-label={`Confirmed item: ${confirmedItem.label}`}
          onClick={() => onSelectItem(confirmedItem)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onSelectItem(confirmedItem);
            }
          }}
          className={`mark-confirmed cursor-pointer ${
            isSelectedItem ? 'mark-confirmed-active' : ''
          } ${shouldPulse ? 'mark-pulse' : ''}`}
        >
          {text}
        </mark>,
      );
    } else {
      nodes.push(<span key={`t-${start}-${end}`}>{text}</span>);
    }
  }

  return (
    <div className="space-y-3">
      <div
        tabIndex={0}
        aria-label="Original client request with inline grounded highlights"
        className="max-h-[580px] overflow-auto whitespace-pre-wrap break-words rounded-lg bg-surface p-1 text-[14.5px] leading-[1.78] text-ink"
      >
        {nodes}
      </div>

      {selection?.status === 'Missing' && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-start gap-2 rounded-lg border border-missing-border bg-missing-bg px-3 py-2 text-xs text-missing"
        >
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>
            <strong>{selection.label ?? 'Selected item'}</strong> is{' '}
            <strong>Missing</strong> — no verbatim substring exists in the
            source text. Defaulting to <strong>To be confirmed</strong>.
          </span>
        </div>
      )}
    </div>
  );
}
