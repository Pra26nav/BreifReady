import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  FileText,
  HelpCircle,
  Lock,
  Mail,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { ROLE_PRESET_LIST, type RolePreset } from '@briefready/analyzer';
import {
  USER_ROLE_OPTIONS,
  deriveDisplayName,
  getGatedActionCopy,
  type AuthProvider,
  type AuthUser,
  type GatedAction,
  type UserRole,
} from '../lib/auth';

type AuthMode = 'signup' | 'signin' | 'magic';
type ModalStep = 'auth' | 'onboarding';

interface AuthModalProps {
  open: boolean;
  gatedAction: GatedAction | null;
  activePreset: RolePreset;
  previewTitle: string;
  previewUnclearQuote?: string;
  onClose: () => void;
  onComplete: (user: AuthUser, isNewSignup: boolean) => void;
}

function GoogleIcon() {
  return (
    <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#1b1b18"
        d="M21.35 11.1h-9.18v2.98h5.27c-.23 1.24-.92 2.29-1.97 2.99v2.48h3.18c1.86-1.72 2.93-4.25 2.93-7.25 0-.69-.06-1.36-.23-1.99Z"
      />
      <path
        fill="#55534b"
        d="M12.17 21.5c2.65 0 4.87-.88 6.49-2.38l-3.18-2.48c-.88.59-2.01.94-3.31.94-2.55 0-4.71-1.72-5.48-4.04H3.41v2.56a9.8 9.8 0 0 0 8.76 5.4Z"
      />
      <path
        fill="#6d6a60"
        d="M6.69 13.54a5.88 5.88 0 0 1 0-3.76V7.22H3.41a9.8 9.8 0 0 0 0 8.88l3.28-2.56Z"
      />
      <path
        fill="#1e3d1c"
        d="M12.17 5.74c1.44 0 2.74.5 3.76 1.47l2.82-2.82C17.03 2.79 14.81 1.82 12.17 1.82a9.8 9.8 0 0 0-8.76 5.4l3.28 2.56c.77-2.32 2.93-4.04 5.48-4.04Z"
      />
    </svg>
  );
}

function GitHubIcon() {
  return (
    <svg className="h-4 w-4 shrink-0 fill-current" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 2C6.48 2 2 6.58 2 12.23c0 4.52 2.87 8.35 6.84 9.7.5.1.68-.22.68-.49 0-.24-.01-1.04-.01-1.88-2.78.62-3.37-1.21-3.37-1.21-.45-1.18-1.11-1.5-1.11-1.5-.91-.64.07-.62.07-.62 1 .07 1.53 1.05 1.53 1.05.9 1.57 2.35 1.12 2.92.86.09-.66.35-1.12.63-1.38-2.22-.26-4.55-1.14-4.55-5.06 0-1.12.39-2.03 1.03-2.75-.1-.26-.45-1.3.1-2.71 0 0 .84-.27 2.75 1.05a9.35 9.35 0 0 1 5 0c1.91-1.32 2.75-1.05 2.75-1.05.55 1.41.2 2.45.1 2.71.64.72 1.03 1.63 1.03 2.75 0 3.93-2.34 4.8-4.57 5.05.36.32.68.94.68 1.9 0 1.37-.01 2.47-.01 2.81 0 .27.18.6.69.49A10.22 10.22 0 0 0 22 12.23C22 6.58 17.52 2 12 2Z" />
    </svg>
  );
}

export function AuthModal({
  open,
  gatedAction,
  activePreset,
  previewTitle,
  previewUnclearQuote,
  onClose,
  onComplete,
}: AuthModalProps) {
  const [step, setStep] = useState<ModalStep>('auth');
  const [mode, setMode] = useState<AuthMode>('signup');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [magicLinkSentTo, setMagicLinkSentTo] = useState<string | null>(null);
  const [pendingUser, setPendingUser] = useState<AuthUser | null>(null);
  const [selectedRole, setSelectedRole] = useState<UserRole>('designer');
  const [selectedPreset, setSelectedPreset] = useState<RolePreset>(activePreset);

  const emailInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setStep('auth');
    setMode('signup');
    setError(null);
    setMagicLinkSentTo(null);
    setPendingUser(null);
    setSelectedPreset(activePreset);
    const prevFocused = document.activeElement as HTMLElement | null;
    window.setTimeout(() => emailInputRef.current?.focus(), 30);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      prevFocused?.focus();
    };
  }, [open, activePreset, onClose]);

  if (!open) return null;

  const copy = getGatedActionCopy(gatedAction);
  const quoteSample =
    previewUnclearQuote && previewUnclearQuote.trim().length > 0
      ? previewUnclearQuote.trim()
      : 'clean modern look';

  const startOnboardingOrFinish = (
    provider: AuthProvider,
    userEmail: string,
    isSignupFlow: boolean,
  ) => {
    const newUser: AuthUser = {
      id: `user-${Date.now()}`,
      email: userEmail,
      displayName: deriveDisplayName(userEmail),
      provider,
      role: selectedRole,
      defaultPreset: selectedPreset,
      createdAt: new Date().toISOString(),
      onboardingComplete: !isSignupFlow,
    };

    if (isSignupFlow) {
      setPendingUser(newUser);
      setStep('onboarding');
      setError(null);
    } else {
      onComplete(newUser, false);
    }
  };

  const handleEmailSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setError('Please enter a valid work email address.');
      return;
    }

    if (mode === 'magic') {
      setError(null);
      setMagicLinkSentTo(trimmedEmail);
      return;
    }

    if (password.trim().length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setError(null);
    startOnboardingOrFinish('email', trimmedEmail, mode === 'signup');
  };

  const handleFinishOnboarding = () => {
    if (!pendingUser) return;
    onComplete(
      {
        ...pendingUser,
        role: selectedRole,
        defaultPreset: selectedPreset,
        onboardingComplete: true,
      },
      true,
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      {/* Backdrop */}
      <button
        type="button"
        aria-label="Close sign-in dialog"
        onClick={onClose}
        className="fixed inset-0 bg-[#1b1b18]/50 backdrop-blur-[2px]"
      />

      {/* Split-Screen Card */}
      <div className="relative z-10 grid w-full max-w-4xl grid-cols-1 overflow-hidden rounded-2xl border border-border-stone bg-surface shadow-2xl md:grid-cols-12">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close modal"
          className="absolute top-3.5 right-3.5 z-20 rounded-md p-1.5 text-ink-muted hover:bg-well hover:text-ink"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>

        {/* Left Column: Auth Form OR 1-Step Post-Signup Onboarding */}
        <div className="flex flex-col justify-between p-6 sm:p-8 md:col-span-7">
          {step === 'auth' ? (
            <div className="space-y-5">
              {/* Brand & Context */}
              <div className="space-y-2 pr-8">
                <div className="flex items-center gap-2">
                  <div className="flex h-7 w-7 items-center justify-center rounded-md bg-brand text-white">
                    <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                  </div>
                  <span className="font-serif text-lg font-bold tracking-tight text-ink">
                    BriefReady
                  </span>
                  <span className="rounded border border-border-stone bg-well px-1.5 py-0.5 font-mono text-[10px] font-semibold text-ink-muted">
                    REV 1.0
                  </span>
                </div>
                <h2
                  id="auth-modal-title"
                  className="text-xl font-semibold tracking-tight text-ink"
                >
                  {copy.title}
                </h2>
                <p className="text-xs leading-relaxed text-ink-muted">
                  {copy.subtitle}
                </p>
              </div>

              {/* Mode Switcher */}
              <div
                className="inline-flex rounded-lg border border-border-stone bg-well p-1"
                role="tablist"
                aria-label="Authentication method"
              >
                {(
                  [
                    { id: 'signup', label: 'Sign Up' },
                    { id: 'signin', label: 'Sign In' },
                    { id: 'magic', label: 'Magic Link' },
                  ] as const
                ).map((tab) => {
                  const active = mode === tab.id;
                  return (
                    <button
                      key={tab.id}
                      role="tab"
                      aria-selected={active}
                      type="button"
                      onClick={() => {
                        setMode(tab.id);
                        setError(null);
                        setMagicLinkSentTo(null);
                      }}
                      className={`rounded-md px-3 py-1 text-xs font-semibold transition-colors ${
                        active
                          ? 'bg-surface text-ink shadow-xs'
                          : 'text-ink-muted hover:text-ink'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              {/* SSO Buttons */}
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() =>
                    startOnboardingOrFinish(
                      'google',
                      'alex.rivera@northside.example',
                      mode !== 'signin',
                    )
                  }
                  className="inline-flex items-center justify-center gap-2 rounded-lg border border-border-strong bg-surface px-3 py-2 text-xs font-semibold text-ink hover:bg-well"
                >
                  <GoogleIcon />
                  Continue with Google
                </button>
                <button
                  type="button"
                  onClick={() =>
                    startOnboardingOrFinish(
                      'github',
                      'dev.builder@github.example',
                      mode !== 'signin',
                    )
                  }
                  className="inline-flex items-center justify-center gap-2 rounded-lg border border-border-strong bg-surface px-3 py-2 text-xs font-semibold text-ink hover:bg-well"
                >
                  <GitHubIcon />
                  Continue with GitHub
                </button>
              </div>

              <div className="flex items-center gap-3 text-[11px] font-medium text-ink-subtle">
                <span className="h-px flex-1 bg-border-stone" />
                <span>or with email</span>
                <span className="h-px flex-1 bg-border-stone" />
              </div>

              {/* Email / Password / Magic Link Form */}
              {mode === 'magic' && magicLinkSentTo ? (
                <div className="space-y-3 rounded-lg border border-confirmed-border bg-confirmed-bg p-4">
                  <div className="flex items-start gap-2.5 text-confirmed">
                    <Sparkles className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <div className="space-y-1 text-xs">
                      <p className="font-semibold">
                        Magic link ready (local mock)
                      </p>
                      <p className="leading-relaxed">
                        Simulated link sent to{' '}
                        <span className="font-mono font-semibold">
                          {magicLinkSentTo}
                        </span>
                        . Click below to finish signing in.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      startOnboardingOrFinish('magic_link', magicLinkSentTo, true)
                    }
                    className="w-full rounded-lg bg-brand px-4 py-2 text-xs font-semibold text-white hover:bg-brand-hover"
                  >
                    Open Magic Link &amp; Continue
                  </button>
                </div>
              ) : (
                <form onSubmit={handleEmailSubmit} className="space-y-3" noValidate>
                  <div className="space-y-1">
                    <label
                      htmlFor="auth-email"
                      className="text-xs font-semibold text-ink"
                    >
                      Work email
                    </label>
                    <div className="relative">
                      <Mail
                        className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-ink-subtle"
                        aria-hidden="true"
                      />
                      <input
                        ref={emailInputRef}
                        id="auth-email"
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@studio.com"
                        autoComplete="email"
                        className="w-full rounded-lg border border-border-strong bg-surface py-2 pr-3 pl-9 text-sm text-ink placeholder:text-ink-subtle focus:border-brand focus:outline-none"
                      />
                    </div>
                  </div>

                  {mode !== 'magic' && (
                    <div className="space-y-1">
                      <label
                        htmlFor="auth-password"
                        className="text-xs font-semibold text-ink"
                      >
                        Password
                      </label>
                      <div className="relative">
                        <Lock
                          className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-ink-subtle"
                          aria-hidden="true"
                        />
                        <input
                          id="auth-password"
                          type="password"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder={
                            mode === 'signup'
                              ? 'Create a password (6+ chars)'
                              : 'Enter your password'
                          }
                          autoComplete={
                            mode === 'signup'
                              ? 'new-password'
                              : 'current-password'
                          }
                          className="w-full rounded-lg border border-border-strong bg-surface py-2 pr-3 pl-9 text-sm text-ink placeholder:text-ink-subtle focus:border-brand focus:outline-none"
                        />
                      </div>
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

                  <button
                    type="submit"
                    className="w-full rounded-lg bg-brand px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-brand-hover"
                  >
                    {mode === 'signup'
                      ? 'Create Account & Continue'
                      : mode === 'signin'
                        ? 'Sign In'
                        : 'Send Mock Magic Link'}
                  </button>
                </form>
              )}

              <p className="flex items-center gap-1.5 font-mono text-[10.5px] leading-relaxed text-ink-subtle">
                <Lock className="h-3 w-3 shrink-0 text-confirmed" aria-hidden="true" />
                <span>
                  Client messages stay scoped to your selected workspace ·
                  local demo auth only.
                </span>
              </p>
            </div>
          ) : (
            /* Step 2: 1-Step Post-Signup Role & Default Preset Selector */
            <div className="space-y-5">
              <div className="space-y-1.5 pr-8">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-confirmed-border/70 bg-confirmed-bg px-2.5 py-0.5 font-mono text-[10.5px] font-semibold text-confirmed">
                  <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                  Step 1 of 1 · Account created
                </span>
                <h2
                  id="auth-modal-title"
                  className="text-xl font-semibold tracking-tight text-ink"
                >
                  Set your role &amp; default preset
                </h2>
                <p className="text-xs leading-relaxed text-ink-muted">
                  Welcome, <strong>{pendingUser?.displayName}</strong>. Pick the
                  role and scope template BriefReady should prioritize first.
                  You can switch anytime in the header.
                </p>
              </div>

              {/* Role Chips */}
              <div className="space-y-2">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-subtle">
                  Your Role
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {USER_ROLE_OPTIONS.map((roleOpt) => {
                    const active = selectedRole === roleOpt.id;
                    return (
                      <button
                        key={roleOpt.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => {
                          setSelectedRole(roleOpt.id);
                          setSelectedPreset(roleOpt.suggestedPreset);
                        }}
                        className={`rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                          active
                            ? 'border-brand bg-brand text-white'
                            : 'border-border-stone bg-well text-ink-muted hover:border-border-strong hover:text-ink'
                        }`}
                      >
                        {roleOpt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Default Preset Cards */}
              <div className="space-y-2">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-subtle">
                  Default Preset (saved locally)
                </p>
                <div className="space-y-2">
                  {ROLE_PRESET_LIST.map((presetOpt) => {
                    const active = selectedPreset === presetOpt.id;
                    return (
                      <button
                        key={presetOpt.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setSelectedPreset(presetOpt.id)}
                        className={`w-full rounded-lg border p-3 text-left transition-colors ${
                          active
                            ? 'border-brand bg-brand-soft/65 ring-1 ring-brand'
                            : 'border-border-stone bg-surface hover:border-border-strong'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-xs font-semibold text-ink">
                            {presetOpt.id}
                          </span>
                          <span className="text-[11px] font-medium text-ink-muted">
                            {presetOpt.name}
                          </span>
                        </div>
                        <p className="mt-1 font-mono text-[10.5px] text-ink-subtle">
                          Top decisions:{' '}
                          {presetOpt.decisionPriorityOrder
                            .slice(0, 3)
                            .join(' → ')}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <button
                type="button"
                onClick={handleFinishOnboarding}
                className="w-full rounded-lg bg-brand px-4 py-2.5 text-xs font-semibold text-white shadow-xs hover:bg-brand-hover"
              >
                Save Preset &amp; Continue
              </button>
            </div>
          )}
        </div>

        {/* Right Column: Live Quote-Anchoring Preview */}
        <aside
          aria-label="Live quote-anchoring preview"
          className="hidden flex-col justify-between border-l border-border-stone bg-paper p-7 md:col-span-5 md:flex"
        >
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10.5px] font-semibold uppercase tracking-wider text-ink-subtle">
                Live Quote-Anchoring Preview
              </span>
              <span className="rounded border border-border-stone bg-surface px-1.5 py-0.5 font-mono text-[10px] font-semibold text-ink-muted">
                REV 1.0
              </span>
            </div>

            <div className="space-y-3 rounded-xl border border-border-stone bg-surface p-4 shadow-xs">
              <p className="truncate text-xs font-semibold text-ink">
                {previewTitle || 'Northside Clinic Patient Intake Portal'}
              </p>

              <p className="text-[13px] leading-7 text-ink-muted">
                &ldquo;We need intake ready before{' '}
                <mark className="mark-confirmed font-medium text-ink">
                  Oakridge clinic opens in Q3
                </mark>
                , with a{' '}
                <mark className="mark-vague font-medium text-ink">
                  {quoteSample}
                </mark>{' '}
                that matches our guidelines.&rdquo;
              </p>

              {/* Mini Flagged Card */}
              <div className="space-y-1.5 rounded-lg border border-unclear-border/70 bg-well p-3">
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <span className="inline-flex items-center gap-1 rounded-full border border-unclear-border/70 bg-unclear-bg px-2 py-0.5 text-[10.5px] font-semibold text-unclear">
                    <HelpCircle className="h-3 w-3" aria-hidden="true" />
                    Unclear
                  </span>
                  <span className="rounded border border-missing-border/70 bg-missing-bg px-2 py-0.5 text-[10.5px] font-semibold text-missing">
                    To be confirmed
                  </span>
                </div>
                <p className="font-mono text-[11px] text-ink">
                  &ldquo;{quoteSample}&rdquo;
                </p>
                <p className="text-[11px] leading-snug text-ink-muted">
                  Subjective descriptor — no testable acceptance criteria yet.
                </p>
              </div>
            </div>
          </div>

          <div className="mt-5 flex items-center gap-2 rounded-lg border border-border-stone bg-surface px-3 py-2 font-mono text-[11px] text-confirmed">
            <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Every claim is verbatim-verified · zero hallucinations</span>
          </div>
        </aside>
      </div>
    </div>
  );
}
