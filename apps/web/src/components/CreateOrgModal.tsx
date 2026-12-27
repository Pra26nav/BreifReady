import { useEffect, useRef, useState } from 'react';
import { Building2, Plus, Trash2, Users, X } from 'lucide-react';
import { ROLE_PRESET_LIST, type RolePreset } from '@briefready/analyzer';
import {
  ORG_BADGE_COLORS,
  ORG_ROLES,
  deriveOrgInitials,
  type OrgInvite,
  type OrgRole,
  type Organization,
} from '../lib/organizations';

interface CreateOrgModalProps {
  open: boolean;
  onClose: () => void;
  onCreate: (org: Organization) => void;
}

export function CreateOrgModal({
  open,
  onClose,
  onCreate,
}: CreateOrgModalProps) {
  const [step, setStep] = useState<1 | 2>(1);
  const [name, setName] = useState('');
  const [initials, setInitials] = useState('');
  const [initialsEdited, setInitialsEdited] = useState(false);
  const [badgeColor, setBadgeColor] = useState<string>(ORG_BADGE_COLORS[0].hex);
  const [defaultPreset, setDefaultPreset] = useState<RolePreset>('web_app');
  const [error, setError] = useState<string | null>(null);

  // Step 2: optional invites
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<OrgRole>('Reviewer');
  const [invites, setInvites] = useState<OrgInvite[]>([]);

  const nameInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setStep(1);
    setName('');
    setInitials('');
    setInitialsEdited(false);
    setBadgeColor(ORG_BADGE_COLORS[0].hex);
    setDefaultPreset('web_app');
    setError(null);
    setInviteEmail('');
    setInviteRole('Reviewer');
    setInvites([]);
    const prevFocused = document.activeElement as HTMLElement | null;
    window.setTimeout(() => nameInputRef.current?.focus(), 25);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      prevFocused?.focus();
    };
  }, [open, onClose]);

  if (!open) return null;

  const displayInitials =
    initials.trim().slice(0, 3).toUpperCase() || deriveOrgInitials(name || 'New Org');

  const handleNameChange = (val: string) => {
    setName(val);
    if (!initialsEdited) {
      setInitials(deriveOrgInitials(val));
    }
    if (error) setError(null);
  };

  const handleGoStep2 = () => {
    if (name.trim().length < 2) {
      setError('Please enter an organization name (at least 2 characters).');
      return;
    }
    setError(null);
    setStep(2);
  };

  const handleAddInvite = () => {
    const trimmed = inviteEmail.trim();
    if (!trimmed || !trimmed.includes('@')) {
      setError('Enter a valid email address to add an invite.');
      return;
    }
    if (invites.some((i) => i.email.toLowerCase() === trimmed.toLowerCase())) {
      setError('That email is already in your invite list.');
      return;
    }
    setError(null);
    setInvites((prev) => [
      ...prev,
      {
        id: `inv-${Date.now()}-${prev.length}`,
        email: trimmed,
        role: inviteRole,
        status: 'Invited',
      },
    ]);
    setInviteEmail('');
  };

  const finalize = (finalInvites: OrgInvite[]) => {
    const org: Organization = {
      id: `org-${Date.now()}`,
      name: name.trim(),
      initials: displayInitials,
      badgeColor,
      defaultPreset,
      invites: [
        {
          id: `inv-owner-${Date.now()}`,
          email: 'you@workspace.local',
          role: 'Owner',
          status: 'Active',
        },
        ...finalInvites,
      ],
      createdAt: new Date().toISOString(),
    };
    onCreate(org);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-org-title"
    >
      <button
        type="button"
        aria-label="Close Create Organization modal"
        onClick={onClose}
        className="fixed inset-0 bg-[#1b1b18]/50 backdrop-blur-[2px]"
      />

      <div className="relative z-10 w-full max-w-lg overflow-hidden rounded-2xl border border-border-stone bg-surface shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-border-stone px-6 py-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="rounded-full border border-border-stone bg-well px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wide text-ink-muted">
                Step {step} of 2
              </span>
              {step === 1 ? (
                <Building2 className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
              ) : (
                <Users className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
              )}
            </div>
            <h2
              id="create-org-title"
              className="text-lg font-semibold tracking-tight text-ink"
            >
              {step === 1 ? 'Create Organization' : 'Invite teammates (optional)'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-md p-1.5 text-ink-muted hover:bg-well hover:text-ink"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="space-y-5 p-6">
          {step === 1 ? (
            <>
              {/* Live Badge Preview + Name */}
              <div className="flex items-center gap-4 rounded-xl border border-border-stone bg-paper p-3.5">
                <div
                  className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-base font-bold text-white"
                  style={{ backgroundColor: badgeColor }}
                  aria-hidden="true"
                >
                  {displayInitials}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-ink">
                    {name.trim() || 'Your Organization Name'}
                  </p>
                  <p className="font-mono text-[11px] text-ink-subtle">
                    default preset: {defaultPreset}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="space-y-1 sm:col-span-2">
                  <label
                    htmlFor="org-name-input"
                    className="text-xs font-semibold text-ink"
                  >
                    Organization name
                  </label>
                  <input
                    ref={nameInputRef}
                    id="org-name-input"
                    type="text"
                    value={name}
                    onChange={(e) => handleNameChange(e.target.value)}
                    placeholder="e.g., Harbor Design Co."
                    className="w-full rounded-lg border border-border-strong bg-surface px-3 py-2 text-sm text-ink placeholder:text-ink-subtle focus:border-brand focus:outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label
                    htmlFor="org-initials-input"
                    className="text-xs font-semibold text-ink"
                  >
                    Initials badge
                  </label>
                  <input
                    id="org-initials-input"
                    type="text"
                    maxLength={3}
                    value={initials}
                    onChange={(e) => {
                      setInitialsEdited(true);
                      setInitials(e.target.value.toUpperCase());
                    }}
                    placeholder="HD"
                    className="w-full rounded-lg border border-border-strong bg-surface px-3 py-2 font-mono text-sm font-semibold uppercase text-ink placeholder:text-ink-subtle focus:border-brand focus:outline-none"
                  />
                </div>
              </div>

              {/* Badge Color Swatches */}
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-ink">Badge color</p>
                <div className="flex items-center gap-2">
                  {ORG_BADGE_COLORS.map((swatch) => {
                    const active = badgeColor === swatch.hex;
                    return (
                      <button
                        key={swatch.id}
                        type="button"
                        aria-label={swatch.label}
                        aria-pressed={active}
                        onClick={() => setBadgeColor(swatch.hex)}
                        className={`h-7 w-7 rounded-md border-2 transition-transform ${
                          active
                            ? 'scale-105 border-ink ring-2 ring-border-strong'
                            : 'border-transparent hover:scale-105'
                        }`}
                        style={{ backgroundColor: swatch.hex }}
                      />
                    );
                  })}
                </div>
              </div>

              {/* Default RolePreset */}
              <div className="space-y-2">
                <p className="text-xs font-semibold text-ink">
                  Default RolePreset
                </p>
                <div className="space-y-1.5">
                  {ROLE_PRESET_LIST.map((presetOpt) => {
                    const active = defaultPreset === presetOpt.id;
                    return (
                      <button
                        key={presetOpt.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setDefaultPreset(presetOpt.id)}
                        className={`flex w-full items-center justify-between rounded-lg border px-3 py-2 text-left transition-colors ${
                          active
                            ? 'border-brand bg-brand-soft/65 ring-1 ring-brand'
                            : 'border-border-stone bg-surface hover:border-border-strong'
                        }`}
                      >
                        <div>
                          <span className="font-mono text-xs font-semibold text-ink">
                            {presetOpt.id}
                          </span>
                          <p className="text-[11px] text-ink-muted">
                            {presetOpt.name}
                          </p>
                        </div>
                        <span className="font-mono text-[10px] text-ink-subtle">
                          {presetOpt.decisionPriorityOrder
                            .slice(0, 2)
                            .join(' → ')}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          ) : (
            /* Step 2: Optional Email Invites */
            <div className="space-y-4">
              <p className="text-xs leading-relaxed text-ink-muted">
                Invite reviewers or stakeholders to{' '}
                <strong className="text-ink">{name.trim()}</strong>. Invites are
                stored locally in this demo workspace.
              </p>

              <div className="flex flex-wrap gap-2">
                <label htmlFor="invite-email-input" className="sr-only">
                  Teammate email
                </label>
                <input
                  id="invite-email-input"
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
                  className="min-w-[180px] flex-1 rounded-lg border border-border-strong bg-surface px-3 py-2 text-sm text-ink placeholder:text-ink-subtle focus:border-brand focus:outline-none"
                />
                <select
                  aria-label="Invite role"
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value as OrgRole)}
                  className="rounded-lg border border-border-strong bg-surface px-2.5 py-2 text-xs font-semibold text-ink focus:border-brand focus:outline-none"
                >
                  {ORG_ROLES.map((role) => (
                    <option key={role} value={role}>
                      {role}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={handleAddInvite}
                  className="inline-flex items-center gap-1 rounded-lg border border-brand bg-brand-soft px-3 py-2 text-xs font-semibold text-brand hover:bg-brand hover:text-white"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Add
                </button>
              </div>

              {invites.length > 0 ? (
                <ul className="divide-y divide-border-stone rounded-lg border border-border-stone bg-well/40">
                  {invites.map((inv) => (
                    <li
                      key={inv.id}
                      className="flex items-center justify-between gap-2 px-3 py-2 text-xs"
                    >
                      <span className="truncate font-mono text-ink">
                        {inv.email}
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="rounded border border-border-stone bg-surface px-2 py-0.5 font-semibold text-ink-muted">
                          {inv.role}
                        </span>
                        <button
                          type="button"
                          aria-label={`Remove ${inv.email}`}
                          onClick={() =>
                            setInvites((prev) =>
                              prev.filter((item) => item.id !== inv.id),
                            )
                          }
                          className="rounded p-1 text-ink-subtle hover:bg-missing-bg hover:text-missing"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="rounded-lg border border-dashed border-border-strong p-5 text-center text-xs text-ink-subtle">
                  No invites added yet — you can skip this step and invite later.
                </div>
              )}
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
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border-stone bg-paper/60 px-6 py-3.5">
          {step === 1 ? (
            <>
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-border-strong bg-surface px-3.5 py-1.5 text-xs font-medium text-ink hover:bg-well"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleGoStep2}
                className="rounded-lg bg-brand px-4 py-1.5 text-xs font-semibold text-white hover:bg-brand-hover"
              >
                Continue to Invites
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setStep(1);
                }}
                className="rounded-lg border border-border-strong bg-surface px-3.5 py-1.5 text-xs font-medium text-ink hover:bg-well"
              >
                Back
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => finalize([])}
                  className="rounded-lg border border-border-stone bg-surface px-3.5 py-1.5 text-xs font-semibold text-ink-muted hover:border-border-strong hover:text-ink"
                >
                  Skip for now
                </button>
                <button
                  type="button"
                  onClick={() => finalize(invites)}
                  className="rounded-lg bg-brand px-4 py-1.5 text-xs font-semibold text-white hover:bg-brand-hover"
                >
                  Create Organization
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
