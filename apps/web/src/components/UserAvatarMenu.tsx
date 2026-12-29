import { useEffect, useRef, useState } from 'react';
import {
  Building2,
  Check,
  Compass,
  LogIn,
  LogOut,
  Plus,
  Settings,
  User,
} from 'lucide-react';
import type { AuthUser } from '../lib/auth';
import type { Organization } from '../lib/organizations';

interface UserAvatarMenuProps {
  user: AuthUser | null;
  organizations: Organization[];
  activeOrg: Organization;
  onSelectOrg: (orgId: string) => void;
  onOpenCreateOrg: () => void;
  onOpenSettings: () => void;
  onReplayTour: () => void;
  onSignIn: () => void;
  onSignOut: () => void;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'BR';
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ''}${parts[1]![0] ?? ''}`.toUpperCase();
}

export function UserAvatarMenu({
  user,
  organizations,
  activeOrg,
  onSelectOrg,
  onOpenCreateOrg,
  onOpenSettings,
  onReplayTour,
  onSignIn,
  onSignOut,
}: UserAvatarMenuProps) {
  const [open, setOpen] = useState(false);
  const [showOrgs, setShowOrgs] = useState(false);
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
        setShowOrgs(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        setShowOrgs(false);
      }
    };
    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const activeRoleLabel = user
    ? user.orgRoleLabel ?? user.role.replace('_', ' / ')
    : 'Guest (Owner preview)';

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={user ? `Account menu for ${user.displayName}` : 'Account & workspace menu'}
        onClick={() => {
          setOpen((v) => !v);
          setShowOrgs(false);
        }}
        className="flex h-8 w-8 items-center justify-center rounded-full border border-border-strong bg-well text-[11px] font-bold text-ink transition-colors hover:border-brand hover:bg-brand-soft hover:text-brand"
      >
        {user ? (
          getInitials(user.displayName)
        ) : (
          <User className="h-4 w-4" aria-hidden="true" />
        )}
      </button>

      {open && (
        <div
          role="menu"
          aria-label="User menu"
          className="absolute right-0 z-40 mt-2 w-64 rounded-xl border border-border-stone bg-surface p-1.5 shadow-xl"
        >
          {/* Identity & Active Role */}
          <div className="border-b border-border-stone px-3 py-2.5">
            <p className="truncate text-xs font-semibold text-ink">
              {user ? user.displayName : 'Guest visitor'}
            </p>
            <p className="truncate font-mono text-[10.5px] text-ink-subtle">
              {user ? user.email : 'Try First mode · local only'}
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <span className="rounded-full border border-brand/30 bg-brand-soft px-2 py-0.5 text-[10px] font-semibold capitalize text-brand">
                Role: {activeRoleLabel}
              </span>
              <span className="rounded border border-border-stone bg-well px-1.5 py-0.5 font-mono text-[10px] text-ink-muted">
                {activeOrg.defaultPreset}
              </span>
            </div>
          </div>

          <div className="space-y-0.5 py-1">
            <button
              role="menuitem"
              type="button"
              onClick={() => {
                setOpen(false);
                onOpenSettings();
              }}
              className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-ink hover:bg-well"
            >
              <Settings className="h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />
              Workspace Settings
            </button>

            <button
              role="menuitem"
              type="button"
              onClick={() => setShowOrgs((s) => !s)}
              className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs font-medium text-ink hover:bg-well"
            >
              <span className="inline-flex items-center gap-2">
                <Building2 className="h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />
                Switch Organization
              </span>
              <span className="font-mono text-[10px] text-ink-subtle">
                {organizations.length}
              </span>
            </button>

            {showOrgs && (
              <div className="mx-1 mb-1 space-y-0.5 rounded-lg border border-border-stone bg-paper/70 p-1">
                {organizations.map((org) => {
                  const active = org.id === activeOrg.id;
                  return (
                    <button
                      key={org.id}
                      type="button"
                      onClick={() => {
                        setOpen(false);
                        setShowOrgs(false);
                        onSelectOrg(org.id);
                      }}
                      className={`flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left text-[11.5px] ${
                        active
                          ? 'bg-brand-soft font-semibold text-brand'
                          : 'text-ink hover:bg-surface'
                      }`}
                    >
                      <span className="truncate">{org.name}</span>
                      {active && (
                        <Check className="h-3 w-3 shrink-0" aria-hidden="true" />
                      )}
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    setShowOrgs(false);
                    onOpenCreateOrg();
                  }}
                  className="flex w-full items-center gap-1.5 rounded-md px-2 py-1.5 text-left text-[11.5px] font-semibold text-brand hover:bg-surface"
                >
                  <Plus className="h-3 w-3" aria-hidden="true" />
                  Create Organization
                </button>
              </div>
            )}

            <button
              role="menuitem"
              type="button"
              onClick={() => {
                setOpen(false);
                onReplayTour();
              }}
              className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-ink hover:bg-well"
            >
              <Compass className="h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />
              Take 3-step tour
            </button>
          </div>

          <div className="border-t border-border-stone pt-1">
            {user ? (
              <button
                role="menuitem"
                type="button"
                onClick={() => {
                  setOpen(false);
                  onSignOut();
                }}
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-missing hover:bg-missing-bg"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                Sign Out
              </button>
            ) : (
              <button
                role="menuitem"
                type="button"
                onClick={() => {
                  setOpen(false);
                  onSignIn();
                }}
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-semibold text-brand hover:bg-brand-soft"
              >
                <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
                Sign In / Create Account
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
