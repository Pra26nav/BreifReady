import {
  ArrowRight,
  Building2,
  CheckCircle2,
  CircleDashed,
  Clock,
  HelpCircle,
  Plus,
  Users,
} from 'lucide-react';
import {
  formatRelativeTime,
  formatRevision,
  type BriefRecord,
  type Organization,
} from '../lib/organizations';

interface WorkspaceHubProps {
  organizations: Organization[];
  activeOrg: Organization;
  orgBriefs: BriefRecord[];
  onSelectOrg: (orgId: string) => void;
  onOpenBrief: (briefId: string) => void;
  onCreateBrief: () => void;
  onOpenCreateOrg: () => void;
}

export function WorkspaceHub({
  organizations,
  activeOrg,
  orgBriefs,
  onSelectOrg,
  onOpenBrief,
  onCreateBrief,
  onOpenCreateOrg,
}: WorkspaceHubProps) {
  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-7 sm:px-6">
      {/* Organization Header Card */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border-stone bg-surface p-6 shadow-[0_1px_2px_rgba(27,27,24,0.03)]">
        <div className="flex items-center gap-4">
          <div
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-base font-bold tracking-tight text-white"
            style={{ backgroundColor: activeOrg.badgeColor }}
            aria-hidden="true"
          >
            {activeOrg.initials}
          </div>
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-serif text-2xl font-bold tracking-tight text-ink">
                {activeOrg.name}
              </h1>
              <span className="rounded-md border border-border-stone bg-well px-2 py-0.5 font-mono text-[11px] font-medium text-ink-muted">
                default: {activeOrg.defaultPreset}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-muted">
              <span className="inline-flex items-center gap-1">
                <Users className="h-3.5 w-3.5" aria-hidden="true" />
                {activeOrg.invites.length} member
                {activeOrg.invites.length === 1 ? '' : 's'}
              </span>
              <span>
                {orgBriefs.length} brief{orgBriefs.length === 1 ? '' : 's'} in
                workspace
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenCreateOrg}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border-strong bg-surface px-3.5 py-2 text-xs font-semibold text-ink hover:bg-well"
          >
            <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
            New Organization
          </button>
          <button
            type="button"
            onClick={onCreateBrief}
            className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-brand-hover"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            New Brief
          </button>
        </div>
      </div>

      {/* Quick Organization Pills */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-ink-subtle">
          Switch Org:
        </span>
        {organizations.map((org) => {
          const active = org.id === activeOrg.id;
          return (
            <button
              key={org.id}
              type="button"
              aria-pressed={active}
              onClick={() => onSelectOrg(org.id)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                active
                  ? 'border-brand bg-brand text-white'
                  : 'border-border-stone bg-surface text-ink-muted hover:border-border-strong hover:text-ink'
              }`}
            >
              <span
                className="flex h-4 w-4 items-center justify-center rounded text-[8.5px] font-bold text-white"
                style={{
                  backgroundColor: active
                    ? 'rgba(255,255,255,0.22)'
                    : org.badgeColor,
                }}
                aria-hidden="true"
              >
                {org.initials}
              </span>
              {org.name}
            </button>
          );
        })}
      </div>

      {/* Briefs Grid */}
      {orgBriefs.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border-strong bg-surface p-12 text-center">
          <p className="text-sm font-semibold text-ink">
            No briefs in {activeOrg.name} yet
          </p>
          <p className="mt-1 text-xs text-ink-muted">
            Create your first brief using the {activeOrg.defaultPreset} preset.
          </p>
          <button
            type="button"
            onClick={onCreateBrief}
            className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-brand px-4 py-2 text-xs font-semibold text-white hover:bg-brand-hover"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            New Brief
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {orgBriefs.map((brief) => {
            const verifiedLabel = `${brief.verifiedCount}/${brief.checkedCount} verified`;
            return (
              <button
                key={brief.id}
                type="button"
                onClick={() => onOpenBrief(brief.id)}
                className="group flex flex-col justify-between gap-4 rounded-xl border border-border-stone bg-surface p-5 text-left shadow-[0_1px_2px_rgba(27,27,24,0.03)] transition-colors hover:border-brand"
              >
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-[15.5px] font-semibold text-ink group-hover:text-brand">
                          {brief.title}
                        </h2>
                        <span className="rounded border border-border-stone bg-well px-1.5 py-0.5 font-mono text-[10px] font-semibold text-ink-muted">
                          {formatRevision(brief.revisionNumber)}
                        </span>
                      </div>
                      <p className="font-mono text-[11px] text-ink-subtle">
                        {brief.senderMeta}
                      </p>
                    </div>
                    <ArrowRight
                      className="mt-1 h-4 w-4 shrink-0 text-ink-subtle transition-transform group-hover:translate-x-0.5 group-hover:text-brand"
                      aria-hidden="true"
                    />
                  </div>

                  {/* Status Pills */}
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    <span className="inline-flex items-center gap-1 rounded-full border border-confirmed-border/70 bg-confirmed-bg px-2.5 py-0.5 text-[11px] font-semibold text-confirmed">
                      <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                      {verifiedLabel}
                    </span>

                    {brief.missingCount > 0 && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-missing-border/70 bg-missing-bg px-2.5 py-0.5 text-[11px] font-semibold text-missing">
                        <CircleDashed className="h-3 w-3" aria-hidden="true" />
                        Missing ({brief.missingCount})
                      </span>
                    )}

                    {brief.unclearCount > 0 && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-unclear-border/70 bg-unclear-bg px-2.5 py-0.5 text-[11px] font-semibold text-unclear">
                        <HelpCircle className="h-3 w-3" aria-hidden="true" />
                        Unclear ({brief.unclearCount})
                      </span>
                    )}
                  </div>
                </div>

                {/* Footer Meta */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border-stone pt-3 text-[11px]">
                  <span className="rounded-md border border-border-stone bg-well px-2 py-0.5 font-mono font-semibold text-ink-muted">
                    {brief.preset}
                  </span>
                  <span className="inline-flex items-center gap-1 font-mono text-ink-subtle">
                    <Clock className="h-3 w-3" aria-hidden="true" />
                    Updated {formatRelativeTime(brief.updatedAt)}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
