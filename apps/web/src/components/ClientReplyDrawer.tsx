import { useEffect, useRef, useState } from 'react';
import { MessageSquarePlus, Sparkles, X } from 'lucide-react';

interface ClientReplyDrawerProps {
  open: boolean;
  replyNumber: number;
  preservedEditsCount: number;
  isMerging: boolean;
  onClose: () => void;
  onSubmit: (replyText: string) => void;
}

export const MESSY_BRIEF_SAMPLE_REPLY = `Thanks for flagging the gaps on "Build a modern website quickly, ASAP, budget TBD"!
Hard deadline: 2027-05-15 for public launch.
Fixed budget: $12,000 cap for v1.
Pages in scope: Homepage, Pricing page, and Contact page.
Features: Waitlist form, analytics tracking, and mobile responsive layout.
Content owner: Sam Rivera will provide final copy, brand assets, and logo by 2027-04-20.
Definition of done: All unit tests passing, WCAG AA audit complete, staging sign-off, and handoff docs delivered.`;

const SAMPLE_REPLY = `Thanks for the questions!
Hard deadline: 2027-04-18 for production launch.
Pages in scope: Login page, Deals dashboard page, Statements page, and Settings page.
Features: Email + SSO login, status filter, and CSV export.
Content owner: Maya Patel will provide final copy, brand assets, and logo by 2027-03-25.
Definition of done: All unit tests passing, WCAG AA audit complete, staging sign-off, and handoff docs delivered.`;

export function ClientReplyDrawer({
  open,
  replyNumber,
  preservedEditsCount,
  isMerging,
  onClose,
  onSubmit,
}: ClientReplyDrawerProps) {
  const [replyText, setReplyText] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const prevFocused = document.activeElement as HTMLElement | null;
    window.setTimeout(() => textareaRef.current?.focus(), 20);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      prevFocused?.focus();
    };
  }, [open, onClose]);

  if (!open) return null;

  const handleMerge = () => {
    const trimmed = replyText.trim();
    if (!trimmed) return;
    onSubmit(trimmed);
    setReplyText('');
  };

  return (
    <div
      className="fixed inset-0 z-40 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-labelledby="reply-drawer-title"
    >
      {/* Backdrop */}
      <button
        type="button"
        aria-label="Close Paste Client Reply drawer"
        onClick={onClose}
        className="fixed inset-0 bg-ink/40 backdrop-blur-[1px]"
      />

      {/* Drawer panel */}
      <div className="relative z-10 flex h-full w-full max-w-lg flex-col border-l border-border-stone bg-surface shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-border-stone px-5 py-4">
          <div className="space-y-0.5">
            <h2
              id="reply-drawer-title"
              className="flex items-center gap-2 text-base font-semibold text-ink"
            >
              <MessageSquarePlus className="h-4 w-4 text-brand" aria-hidden="true" />
              Re-Ingest Client Reply #{replyNumber}
            </h2>
            <p className="text-xs text-ink-muted">
              Answers append below the original request without shifting prior
              offsets. Resolved Unclear/Missing items flip to Confirmed.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            className="rounded-md p-1.5 text-ink-muted hover:bg-paper hover:text-ink"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex flex-1 flex-col gap-3 overflow-auto p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label
              htmlFor="client-reply-textarea"
              className="text-xs font-semibold uppercase tracking-wider text-ink-subtle"
            >
              Client email / message
            </label>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                data-testid="insert-messy-brief-reply"
                onClick={() => setReplyText(MESSY_BRIEF_SAMPLE_REPLY)}
                className="inline-flex items-center gap-1 rounded-md border border-brand/40 bg-brand-soft px-2 py-1 text-[11px] font-semibold text-brand hover:border-brand"
                title='One-click reply for "Build a modern website quickly, ASAP, budget TBD"'
              >
                <Sparkles className="h-3 w-3" aria-hidden="true" />
                Messy brief reply
              </button>
              <button
                type="button"
                onClick={() => setReplyText(SAMPLE_REPLY)}
                className="inline-flex items-center gap-1 rounded-md border border-border-stone bg-paper px-2 py-1 text-[11px] font-medium text-ink hover:border-ink"
              >
                <Sparkles className="h-3 w-3" aria-hidden="true" />
                Insert sample reply
              </button>
            </div>
          </div>

          <textarea
            ref={textareaRef}
            id="client-reply-textarea"
            value={replyText}
            onChange={(e) => setReplyText(e.target.value)}
            placeholder="Paste the client's answers to your follow-up questions here..."
            className="min-h-[260px] flex-1 resize-y rounded-lg border border-border-strong bg-paper/45 p-3.5 text-[14px] leading-relaxed text-ink placeholder:text-ink-subtle focus:border-ink focus:bg-surface focus:outline-none"
          />

          <div className="rounded-lg border border-confirmed/30 bg-confirmed-bg px-3.5 py-2.5 text-xs text-confirmed">
            <strong>Manual edits preserved:</strong>{' '}
            {preservedEditsCount > 0
              ? `${preservedEditsCount} edited brief/checklist/question field${preservedEditsCount === 1 ? '' : 's'} will remain untouched during merge.`
              : 'Any inline edits you make are never overwritten by re-ingestion.'}
          </div>
        </div>

        <div className="flex items-center justify-end gap-2.5 border-t border-border-stone bg-paper/50 px-5 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-border-strong bg-surface px-3.5 py-1.5 text-xs font-medium text-ink hover:bg-paper"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!replyText.trim() || isMerging}
            onClick={handleMerge}
            className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-4 py-1.5 text-xs font-semibold text-white hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-45"
          >
            {isMerging ? 'Merging...' : 'Merge Reply'}
          </button>
        </div>
      </div>
    </div>
  );
}
