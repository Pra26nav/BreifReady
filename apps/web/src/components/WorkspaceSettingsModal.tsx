import { useEffect, useRef, useState } from 'react';
import { Lock, Plus, Settings, Trash2, Users, X } from 'lucide-react';
import { ROLE_PRESET_LIST, type RolePreset } from '@briefready/analyzer';
import {
  ORG_ROLES,
  type CustomVagueTerm,
  type OrgInvite,
  type OrgRole,
  type Organization,
} from '../lib/organizations';

export type SettingsTab = 'general' | 'lexicon' | 'team';

interface WorkspaceSettingsModalProps {
  open: boolean;
  initialTab?: SettingsTab;
  organization: Organization;
  onClose: () => void;
  onSave: (patch: {
    defaultPreset: RolePreset;
    customVagueTerms: CustomVagueTerm[];
    invites: OrgInvite[];
  }) => void;
}

export function WorkspaceSettingsModal({
  open,
  initialTab = 'general',
  organization,
  onClose,
  onSave,
}: WorkspaceSettingsModalProps) {
  const [tab, setTab] = useState<SettingsTab>(initialTab);
  const [defaultPreset, setDefaultPreset] = useState<RolePreset>(
    organization.defaultPreset,
  );
  const [customTerms, setCustomTerms] = useState<CustomVagueTerm[]>(
    organization.customVagueTerms ?? [],
  );
  const [newTerm, setNewTerm] = useState('');
  const [newTermWhy, setNewTermWhy] = useState('');

  const [invites, setInvites] = useState<OrgInvite[]>(organization.invites);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<OrgRole>('Reviewer');
  const [error, setError] = useState<string | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const prevFocused = document.activeElement as HTMLElement | null;
    setTab(initialTab);
    setDefaultPreset(organization.defaultPreset);
    setCustomTerms(organization.customVagueTerms ?? []);
    setInvites(organization.invites);
    setNewTerm('');
    setNewTermWhy('');
    setInviteEmail('');
    setInviteRole('Reviewer');
    setError(null);
    window.setTimeout(() => closeBtnRef.current?.focus(), 20);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      prevFocused?.focus();
    };
  }, [open, initialTab, organization, onClose]);

  if (!open) return null;

  const handleAddTerm = () => {
    const clean = newTerm.trim();
    if (!clean) {
      setError('Enter a word or short phrase to flag.');
      return;
    }
    if (customTerms.some((t) => t.term.toLowerCase() === clean.toLowerCase())) {
      setError(`"${clean}" is already in this workspace's custom vague-term list.`);
      return;
    }
    setError(null);
    setCustomTerms((prev) => [
      ...prev,
      {
        id: `term-${Date.now()}`,
        term: clean,
        whyRisky:
          newTermWhy.trim() ||
          `Custom workspace ambiguity flag for "${clean}" — define concrete acceptance criteria.`,
      },
    ]);
    setNewTerm('');
    setNewTermWhy('');
  };

  const handleAddInvite = () => {
    const trimmed = inviteEmail.trim();
    if (!trimmed || !trimmed.includes('@')) {
      setError('Enter a valid email address.');
      return;
    }
    if (invites.some((i) => i.email.toLowerCase() === trimmed.toLowerCase())) {
      setError('That teammate is already invited.');
      return;
    }
    setError(null);
    setInvites((prev) => [
      ...prev,
      {
        id: `inv-${Date.now()}`,
        email: trimmed,
        role: inviteRole,
        status: 'Invited',
      },
    ]);
    setInviteEmail('');
  };

  const handleSave = () => {
    onSave({ defaultPreset, customVagueTerms: customTerms, invites });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="workspace-settings-title"
    >
      <button
        type="button"
        aria-label="Close Workspace Settings"
        onClick={onClose}
        className="fixed inset-0 bg-[#1b1b18]/50 backdrop-blur-[2px]"
      />

      <div className="relative z-10 flex w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-border-stone bg-surface shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-border-stone px-6 py-4">
          <div className="space-y-0.5">
            <h2
              id="workspace-settings-title"
              className="flex items-center gap-2 text-lg font-semibold text-ink"
            >
              <Settings className="h-4 w-4 text-brand" aria-hidden="true" />
              Workspace Settings
            </h2>
            <p className="font-mono text-[11px] text-ink-subtle">
              {organization.name} · stored locally
            </p>
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="rounded-md p-1.5 text-ink-muted hover:bg-well hover:text-ink"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Sub-tabs */}
        <div className="flex items-center gap-4 border-b border-border-stone bg-paper/55 px-6 pt-2.5">
          {(
            [
              { id: 'general', label: 'Default Preset' },
              {
                id: 'lexicon',
                label: `Custom Vague Terms (${customTerms.length})`,
              },
              { id: 'team', label: `Team & Invites (${invites.length})` },
            ] as const
          ).map((t) => {
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  setTab(t.id);
                  setError(null);
                }}
                className={`border-b-2 pb-2.5 text-xs font-semibold transition-colors ${
                  active
                    ? 'border-brand text-ink'
                    : 'border-transparent text-ink-muted hover:text-ink'
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="max-h-[420px] space-y-4 overflow-auto p-6">
          {tab === 'general' && (
            <div className="space-y-3">
              <p className="text-xs leading-relaxed text-ink-muted">
                Choose the default <code className="font-mono">RolePreset</code>{' '}
                for new briefs created in{' '}
                <strong className="text-ink">{organization.name}</strong>.
              </p>
              <div className="space-y-2">
                {ROLE_PRESET_LIST.map((presetOpt) => {
                  const active = defaultPreset === presetOpt.id;
                  return (
                    <button
                      key={presetOpt.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setDefaultPreset(presetOpt.id)}
                      className={`flex w-full items-center justify-between rounded-lg border p-3.5 text-left transition-colors ${
                        active
                          ? 'border-brand bg-brand-soft/65 ring-1 ring-brand'
                          : 'border-border-stone bg-surface hover:border-border-strong'
                      }`}
                    >
                      <div>
                        <span className="font-mono text-xs font-semibold text-ink">
                          {presetOpt.id}
                        </span>
                        <p className="mt-0.5 text-xs text-ink-muted">
                          {presetOpt.description}
                        </p>
                      </div>
                      <span className="shrink-0 font-mono text-[10px] text-ink-subtle">
                        {presetOpt.decisionPriorityOrder
                          .slice(0, 2)
                          .join(' → ')}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'lexicon' && (
            <div className="space-y-4">
              <p className="text-xs leading-relaxed text-ink-muted">
                Add organization-specific ambiguous terms to flag alongside the
                built-in lexicon (<em>modern, simple, ASAP, clean, scalable, user-friendly</em>).
                Matches highlight live in your source text.
              </p>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
                <input
                  type="text"
                  value={newTerm}
                  onChange={(e) => setNewTerm(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddTerm();
                    }
                  }}
                  placeholder="Term (e.g., seamless)"
                  aria-label="Custom vague term"
                  className="rounded-lg border border-border-strong bg-surface px-3 py-2 text-xs text-ink placeholder:text-ink-subtle focus:border-brand focus:outline-none sm:col-span-4"
                />
                <input
                  type="text"
                  value={newTermWhy}
                  onChange={(e) => setNewTermWhy(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddTerm();
                    }
                  }}
                  placeholder="Why risky? (optional)"
                  aria-label="Why term is risky"
                  className="rounded-lg border border-border-strong bg-surface px-3 py-2 text-xs text-ink placeholder:text-ink-subtle focus:border-brand focus:outline-none sm:col-span-6"
                />
                <button
                  type="button"
                  onClick={handleAddTerm}
                  className="inline-flex items-center justify-center gap-1 rounded-lg bg-brand px-3 py-2 text-xs font-semibold text-white hover:bg-brand-hover sm:col-span-2"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Add
                </button>
              </div>

              {customTerms.length > 0 ? (
                <ul className="divide-y divide-border-stone rounded-lg border border-border-stone bg-well/40">
                  {customTerms.map((entry) => (
                    <li
                      key={entry.id}
                      className="flex items-start justify-between gap-3 px-3.5 py-2.5 text-xs"
                    >
                      <div className="min-w-0">
                        <span className="inline-flex rounded-full border border-unclear-border/70 bg-unclear-bg px-2 py-0.5 font-mono text-[11px] font-semibold text-unclear">
                          {entry.term}
                        </span>
                        <p className="mt-1 text-ink-muted">{entry.whyRisky}</p>
                      </div>
                      <button
                        type="button"
                        aria-label={`Remove "${entry.term}"`}
                        onClick={() =>
                          setCustomTerms((prev) =>
                            prev.filter((t) => t.id !== entry.id),
                          )
                        }
                        className="rounded p-1 text-ink-subtle hover:bg-missing-bg hover:text-missing"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="rounded-lg border border-dashed border-border-strong p-5 text-center text-xs text-ink-subtle">
                  No custom vague terms yet. Try adding{' '}
                  <strong className="text-ink">seamless</strong>,{' '}
                  <strong className="text-ink">fast</strong>, or{' '}
                  <strong className="text-ink">intuitive</strong>.
                </div>
              )}
            </div>
          )}

          {tab === 'team' && (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-2">
                <input
                  type="email"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddInvite();
                    }
                  }}
                  placeholder="teammate@company.com"
                  aria-label="Teammate email"
                  className="min-w-[180px] flex-1 rounded-lg border border-border-strong bg-surface px-3 py-2 text-xs text-ink placeholder:text-ink-subtle focus:border-brand focus:outline-none"
                />
                <select
                  aria-label="Teammate role"
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value as OrgRole)}
                  className="rounded-lg border border-border-strong bg-surface px-2.5 py-2 text-xs font-semibold text-ink focus:border-brand focus:outline-none"
                >
                  {ORG_ROLES.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={handleAddInvite}
                  className="inline-flex items-center gap-1 rounded-lg bg-brand px-3 py-2 text-xs font-semibold text-white hover:bg-brand-hover"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Invite
                </button>
              </div>

              <ul className="divide-y divide-border-stone rounded-lg border border-border-stone bg-well/40">
                {invites.map((inv) => (
                  <li
                    key={inv.id}
                    className="flex items-center justify-between gap-2 px-3.5 py-2.5 text-xs"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <Users className="h-3.5 w-3.5 shrink-0 text-ink-subtle" aria-hidden="true" />
                      <span className="truncate font-mono text-ink">
                        {inv.email}
                      </span>
                      <span className="rounded bg-surface px-1.5 py-0.5 text-[10px] font-medium text-ink-subtle ring-1 ring-border-stone">
                        {inv.status}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <select
                        aria-label={`Role for ${inv.email}`}
                        value={inv.role}
                        onChange={(e) =>
                          setInvites((prev) =>
                            prev.map((row) =>
                              row.id === inv.id
                                ? { ...row, role: e.target.value as OrgRole }
                                : row,
                            ),
                          )
                        }
                        className="rounded border border-border-stone bg-surface px-2 py-0.5 text-[11px] font-semibold text-ink"
                      >
                        {ORG_ROLES.map((r) => (
                          <option key={r} value={r}>
                            {r}
                          </option>
                        ))}
                      </select>
                      {invites.length > 1 && (
                        <button
                          type="button"
                          aria-label={`Remove ${inv.email}`}
                          onClick={() =>
                            setInvites((prev) =>
                              prev.filter((row) => row.id !== inv.id),
                            )
                          }
                          className="rounded p-1 text-ink-subtle hover:bg-missing-bg hover:text-missing"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {error && (
            <p
              role="alert"
              className="rounded-md border border-missing-border bg-missing-bg px-3 py-1.5 text-xs font-medium text-missing"
            >
              {error}
            </p>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-stone bg-paper/60 px-6 py-3.5">
          <span className="inline-flex items-center gap-1.5 text-[11px] text-ink-muted">
            <Lock className="h-3 w-3 text-confirmed" aria-hidden="true" />
            Client messages stay scoped to {organization.name}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-border-strong bg-surface px-3.5 py-1.5 text-xs font-medium text-ink hover:bg-well"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="rounded-lg bg-brand px-4 py-1.5 text-xs font-semibold text-white hover:bg-brand-hover"
            >
              Save Settings
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
