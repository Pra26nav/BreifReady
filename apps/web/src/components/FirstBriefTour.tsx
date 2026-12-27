import { useEffect } from 'react';
import { ArrowRight, LocateFixed, MailPlus, MessageSquare, X } from 'lucide-react';

export type TourStepIndex = 0 | 1 | 2;

interface FirstBriefTourProps {
  open: boolean;
  step: TourStepIndex;
  onStepChange: (next: TourStepIndex) => void;
  onSkip: () => void;
  onFinish: () => void;
}

const TOUR_STEPS = [
  {
    badge: '1 of 3',
    title: 'Quote-anchored span jumps',
    body: 'Click any sage (Confirmed) or peach (Unclear) highlight in the left pane—or hit Jump to Quote on any finding—to scroll directly to the exact verbatim sentence.',
    icon: LocateFixed,
    positionClass: 'bottom-5 left-5',
  },
  {
    badge: '2 of 3',
    title: 'Prioritized Client Questions & Copy',
    body: 'Open Client Questions to reorder or edit follow-up prompts, then use Copy Markdown or Copy Plain Text to drop them straight into an email.',
    icon: MessageSquare,
    positionClass: 'bottom-5 right-5',
  },
  {
    badge: '3 of 3',
    title: 'Re-Ingest Reply without wiping edits',
    body: 'When the client answers, click Re-Ingest Reply in the top-right header. Resolved items flip to Confirmed, REV bumps up, and your manual edits stay untouched.',
    icon: MailPlus,
    positionClass: 'top-20 right-5',
  },
] as const;

export function FirstBriefTour({
  open,
  step,
  onStepChange,
  onSkip,
  onFinish,
}: FirstBriefTourProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onSkip();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onSkip]);

  if (!open) return null;

  const current = TOUR_STEPS[step];
  const Icon = current.icon;
  const isLast = step === 2;

  return (
    <div
      role="dialog"
      aria-live="polite"
      aria-label={`BriefReady tour step ${step + 1} of 3: ${current.title}`}
      className={`fixed z-40 w-[330px] max-w-[calc(100vw-2rem)] rounded-xl border border-brand bg-surface p-4 shadow-2xl ${current.positionClass}`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-md bg-brand text-white">
            <Icon className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
          <span className="rounded-full border border-border-stone bg-well px-2 py-0.5 font-mono text-[10px] font-semibold text-ink-muted">
            Tip {current.badge}
          </span>
        </div>
        <button
          type="button"
          onClick={onSkip}
          aria-label="Skip tour"
          className="rounded p-1 text-ink-subtle hover:bg-well hover:text-ink"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      <h3 className="mt-3 text-sm font-semibold text-ink">{current.title}</h3>
      <p className="mt-1 text-xs leading-relaxed text-ink-muted">
        {current.body}
      </p>

      {/* Progress dots */}
      <div className="mt-3 flex items-center gap-1.5" aria-hidden="true">
        {TOUR_STEPS.map((_, idx) => (
          <span
            key={idx}
            className={`h-1.5 rounded-full transition-all ${
              idx === step ? 'w-5 bg-brand' : 'w-1.5 bg-border-stone'
            }`}
          />
        ))}
      </div>

      <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-border-stone pt-3">
        <button
          type="button"
          onClick={onSkip}
          className="text-xs font-medium text-ink-muted hover:text-ink hover:underline"
        >
          Skip tour
        </button>
        <div className="flex items-center gap-1.5">
          {step > 0 && (
            <button
              type="button"
              onClick={() => onStepChange((step - 1) as TourStepIndex)}
              className="rounded-md border border-border-strong bg-surface px-2.5 py-1 text-xs font-medium text-ink hover:bg-well"
            >
              Back
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              if (isLast) onFinish();
              else onStepChange((step + 1) as TourStepIndex);
            }}
            className="inline-flex items-center gap-1 rounded-md bg-brand px-3 py-1 text-xs font-semibold text-white hover:bg-brand-hover"
          >
            {isLast ? 'Finish' : 'Next'}
            {!isLast && <ArrowRight className="h-3 w-3" aria-hidden="true" />}
          </button>
        </div>
      </div>
    </div>
  );
}
