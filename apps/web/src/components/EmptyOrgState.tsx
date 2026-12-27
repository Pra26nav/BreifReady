import { ArrowRight, ClipboardPaste, Lock, Sparkles, UserPlus } from 'lucide-react';
import type { Organization } from '../lib/organizations';

interface EmptyOrgStateProps {
  activeOrg: Organization;
  onPasteRequest: () => void;
  onTrySample: () => void;
  onInviteTeammate: () => void;
}

/**
 * Calm editorial onboarding state shown whenever an organization has no briefs yet,
 * replacing any blank split-pane view with three concrete first actions.
 */
export function EmptyOrgState({
  activeOrg,
  onPasteRequest,
  onTrySample,
  onInviteTeammate,
}: EmptyOrgStateProps) {
  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
      <div className="rounded-2xl border border-border-stone bg-surface p-8 text-center shadow-[0_1px_2px_rgba(27,27,24,0.03)] sm:p-10">
        <div
          className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl text-base font-bold text-white"
          style={{ backgroundColor: activeOrg.badgeColor }}
          aria-hidden="true"
        >
          {activeOrg.initials}
        </div>

        <h1 className="font-serif text-2xl font-bold tracking-tight text-ink sm:text-3xl">
          Welcome to {activeOrg.name}
        </h1>
        <p className="mx-auto mt-2 max-w-xl text-sm leading-relaxed text-ink-muted">
          Turn your first messy client message into a quote-anchored brief,
          prioritized questions, and a clean checklist. Default preset:{' '}
          <span className="rounded border border-border-stone bg-well px-1.5 py-0.5 font-mono text-xs font-semibold text-ink">
            {activeOrg.defaultPreset}
          </span>
        </p>

        {/* Three Primary Onboarding Actions */}
        <div className="mt-8 grid grid-cols-1 gap-4 text-left md:grid-cols-3">
          <button
            type="button"
            onClick={onPasteRequest}
            className="group flex flex-col justify-between gap-4 rounded-xl border border-brand bg-brand-soft/45 p-5 transition-colors hover:bg-brand-soft"
          >
            <div className="space-y-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand text-white">
                <ClipboardPaste className="h-4 w-4" aria-hidden="true" />
              </div>
              <h2 className="text-[14.5px] font-semibold text-ink">
                Paste a client email/chat
              </h2>
              <p className="text-xs leading-relaxed text-ink-muted">
                Start fresh with an email, Slack thread, or meeting note and get
                exact substring citations instantly.
              </p>
            </div>
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-brand">
              Start blank brief
              <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
            </span>
          </button>

          <button
            type="button"
            onClick={onTrySample}
            className="group flex flex-col justify-between gap-4 rounded-xl border border-border-stone bg-surface p-5 transition-colors hover:border-brand"
          >
            <div className="space-y-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-confirmed-border bg-confirmed-bg text-confirmed">
                <Sparkles className="h-4 w-4" aria-hidden="true" />
              </div>
              <h2 className="text-[14.5px] font-semibold text-ink">
                Try a sample brief
              </h2>
              <p className="text-xs leading-relaxed text-ink-muted">
                Explore the Northside Clinic intake email with pre-anchored
                quotes, vague terms, and client questions.
              </p>
            </div>
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-ink group-hover:text-brand">
              Load sample
              <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
            </span>
          </button>

          <button
            type="button"
            onClick={onInviteTeammate}
            className="group flex flex-col justify-between gap-4 rounded-xl border border-border-stone bg-surface p-5 transition-colors hover:border-brand"
          >
            <div className="space-y-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-border-strong bg-well text-ink">
                <UserPlus className="h-4 w-4" aria-hidden="true" />
              </div>
              <h2 className="text-[14.5px] font-semibold text-ink">
                Invite a teammate
              </h2>
              <p className="text-xs leading-relaxed text-ink-muted">
                Add reviewers or viewers to review quotes, resolve missing
                decisions, and approve the final brief.
              </p>
            </div>
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-ink group-hover:text-brand">
              Manage team
              <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
            </span>
          </button>
        </div>

        {/* Privacy / Trust Cue */}
        <div className="mt-7 inline-flex items-center gap-2 rounded-full border border-border-stone bg-well px-3.5 py-1.5 text-xs text-ink-muted">
          <Lock className="h-3.5 w-3.5 text-confirmed" aria-hidden="true" />
          <span>
            Client messages stay scoped to{' '}
            <strong className="font-semibold text-ink">{activeOrg.name}</strong>.
            No external API keys required.
          </span>
        </div>
      </div>
    </div>
  );
}
