import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, FileText, Plus } from 'lucide-react';
import {
  formatRevision,
  type BriefRecord,
  type Organization,
} from '../lib/organizations';

interface BreadcrumbSwitchersProps {
  organizations: Organization[];
  activeOrg: Organization;
  orgBriefs: BriefRecord[];
  activeBrief: BriefRecord | null;
  activeView: 'workspace' | 'hub';
  onOpenHub: () => void;
  onSelectOrg: (orgId: string) => void;
  onOpenCreateOrg: () => void;
  onSelectBrief: (briefId: string) => void;
  onCreateBrief: () => void;
  onOpenAudit: () => void;
}

export function BreadcrumbSwitchers({
  organizations,
  activeOrg,
  orgBriefs,
  activeBrief,
  activeView,
  onOpenHub,
  onSelectOrg,
  onOpenCreateOrg,
  onSelectBrief,
  onCreateBrief,
  onOpenAudit,
}: BreadcrumbSwitchersProps) {
  const [openMenu, setOpenMenu] = useState<'org' | 'brief' | null>(null);
  const wrapperRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!openMenu) return;
    const onPointerDown = (e: MouseEvent) => {
      if (
        wrapperRef.current &&
        !wrapperRef.current.contains(e.target as Node)
      ) {
        setOpenMenu(null);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenMenu(null);
    };
    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [openMenu]);

  return (
    <div ref={wrapperRef} className="flex min-w-0 items-center gap-1.5 sm:gap-2">
      {/* Clicking BriefReady opens the Workspace Hub */}
      <button
        type="button"
        onClick={() => {
          setOpenMenu(null);
          onOpenHub();
        }}
        title="Open Workspace Hub"
        aria-current={activeView === 'hub' ? 'page' : undefined}
        className="group inline-flex shrink-0 items-center gap-2 rounded-md px-1 py-1 hover:bg-well"
      >
        <span
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-brand text-white transition-colors group-hover:bg-brand-hover"
          aria-hidden="true"
        >
          <FileText className="h-3.5 w-3.5" />
        </span>
        <span className="font-serif text-[19px] font-bold leading-none tracking-tight text-ink sm:text-[20px]">
          BriefReady
        </span>
      </button>

      <span className="text-border-strong" aria-hidden="true">
        /
      </span>

      {/* Organization Dropdown Switcher */}
      <div className="relative">
        <button
          type="button"
          aria-haspopup="menu"
          aria-expanded={openMenu === 'org'}
          onClick={() => setOpenMenu((m) => (m === 'org' ? null : 'org'))}
          className="inline-flex max-w-[165px] items-center gap-1.5 rounded-md border border-transparent px-1.5 py-1 text-[13px] font-medium text-ink hover:border-border-stone hover:bg-well sm:max-w-[200px]"
        >
          <span
            className="flex h-5 w-5 shrink-0 items-center justify-center rounded text-[9.5px] font-bold tracking-tight text-white"
            style={{ backgroundColor: activeOrg.badgeColor }}
            aria-hidden="true"
          >
            {activeOrg.initials}
          </span>
          <span className="truncate">{activeOrg.name}</span>
          <ChevronDown
            className="h-3.5 w-3.5 shrink-0 text-ink-subtle"
            aria-hidden="true"
          />
        </button>

        {openMenu === 'org' && (
          <div
            role="menu"
            aria-label="Switch organization"
            className="absolute left-0 z-40 mt-1.5 w-64 rounded-xl border border-border-stone bg-surface p-1.5 shadow-xl"
          >
            <p className="px-2.5 pt-1 pb-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-ink-subtle">
              Organizations
            </p>
            <div className="space-y-0.5">
              {organizations.map((org) => {
                const isActive = org.id === activeOrg.id;
                return (
                  <button
                    key={org.id}
                    role="menuitem"
                    type="button"
                    onClick={() => {
                      setOpenMenu(null);
                      onSelectOrg(org.id);
                    }}
                    className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs transition-colors ${
                      isActive
                        ? 'bg-brand-soft/75 font-semibold text-ink'
                        : 'text-ink-muted hover:bg-well hover:text-ink'
                    }`}
                  >
                    <span
                      className="flex h-6 w-6 shrink-0 items-center justify-center rounded text-[10px] font-bold text-white"
                      style={{ backgroundColor: org.badgeColor }}
                      aria-hidden="true"
                    >
                      {org.initials}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[12.5px] font-semibold text-ink">
                        {org.name}
                      </p>
                      <p className="font-mono text-[10px] text-ink-subtle">
                        default: {org.defaultPreset} · {org.invites.length}{' '}
                        member{org.invites.length === 1 ? '' : 's'}
                      </p>
                    </div>
                    {isActive && (
                      <Check
                        className="h-3.5 w-3.5 shrink-0 text-brand"
                        aria-hidden="true"
                      />
                    )}
                  </button>
                );
              })}
            </div>

            <div className="my-1.5 h-px bg-border-stone" />
            <button
              role="menuitem"
              type="button"
              onClick={() => {
                setOpenMenu(null);
                onOpenCreateOrg();
              }}
              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-semibold text-brand hover:bg-brand-soft/60"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Create Organization
            </button>
          </div>
        )}
      </div>

      {/* Project / Brief Switcher (shown in workspace view) */}
      {activeView === 'workspace' && activeBrief && (
        <>
          <span className="text-border-strong" aria-hidden="true">
            /
          </span>

          <div className="relative flex min-w-0 items-center gap-1.5">
            <button
              type="button"
              aria-haspopup="menu"
              aria-expanded={openMenu === 'brief'}
              onClick={() => setOpenMenu((m) => (m === 'brief' ? null : 'brief'))}
              className="inline-flex max-w-[180px] items-center gap-1 rounded-md border border-transparent px-1.5 py-1 text-[13px] font-semibold text-ink hover:border-border-stone hover:bg-well sm:max-w-[260px]"
            >
              <span className="truncate">{activeBrief.title}</span>
              <ChevronDown
                className="h-3.5 w-3.5 shrink-0 text-ink-subtle"
                aria-hidden="true"
              />
            </button>

            <button
              type="button"
              onClick={onOpenAudit}
              title="View revision & audit history"
              className="hidden shrink-0 rounded border border-border-stone bg-well px-2 py-0.5 font-mono text-[10px] font-semibold tracking-wide text-ink-muted hover:border-border-strong hover:text-ink sm:inline-flex"
            >
              {formatRevision(activeBrief.revisionNumber)}
            </button>

            {openMenu === 'brief' && (
              <div
                role="menu"
                aria-label="Switch brief"
                className="absolute left-0 top-full z-40 mt-1.5 w-72 rounded-xl border border-border-stone bg-surface p-1.5 shadow-xl"
              >
                <p className="px-2.5 pt-1 pb-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-ink-subtle">
                  Briefs in {activeOrg.name}
                </p>
                <div className="max-h-64 space-y-0.5 overflow-auto">
                  {orgBriefs.map((brief) => {
                    const isActive = brief.id === activeBrief.id;
                    return (
                      <button
                        key={brief.id}
                        role="menuitem"
                        type="button"
                        onClick={() => {
                          setOpenMenu(null);
                          onSelectBrief(brief.id);
                        }}
                        className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition-colors ${
                          isActive
                            ? 'bg-brand-soft/75 text-ink'
                            : 'text-ink-muted hover:bg-well hover:text-ink'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span className="truncate font-semibold text-ink">
                              {brief.title}
                            </span>
                            <span className="shrink-0 rounded border border-border-stone bg-surface px-1 py-0 font-mono text-[9.5px] font-semibold text-ink-muted">
                              {formatRevision(brief.revisionNumber)}
                            </span>
                          </div>
                          <p className="mt-0.5 font-mono text-[10px] text-ink-subtle">
                            {brief.preset} · {brief.verifiedCount}/
                            {brief.checkedCount} verified
                            {brief.missingCount > 0
                              ? ` · ${brief.missingCount} missing`
                              : ''}
                          </p>
                        </div>
                        {isActive && (
                          <Check
                            className="h-3.5 w-3.5 shrink-0 text-brand"
                            aria-hidden="true"
                          />
                        )}
                      </button>
                    );
                  })}
                </div>

                <div className="my-1.5 h-px bg-border-stone" />
                <button
                  role="menuitem"
                  type="button"
                  onClick={() => {
                    setOpenMenu(null);
                    onCreateBrief();
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-semibold text-brand hover:bg-brand-soft/60"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  New Brief
                </button>
              </div>
            )}
          </div>
        </>
      )}

      {activeView === 'hub' && (
        <>
          <span className="text-border-strong" aria-hidden="true">
            /
          </span>
          <span className="font-mono text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
            Workspace Hub
          </span>
        </>
      )}
    </div>
  );
}
