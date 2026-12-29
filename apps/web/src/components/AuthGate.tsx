import { useState, type FormEvent } from 'react';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  FileText,
  HelpCircle,
  Lock,
  Mail,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import {
  DEMO_USER_PROFILE,
  createDemoAuthUser,
  deriveDisplayName,
  isValidAuthEmail,
  type AuthUser,
} from '../lib/auth';

type GateTab = 'signin' | 'signup';

interface AuthGateProps {
  onAuthenticated: (user: AuthUser, targetOrgId?: string) => void;
}

/**
 * Full-screen Login / Sign-Up gate rendered BEFORE the sidebar, header, or
 * workspace mounts whenever no session exists in localStorage.
 */
export function AuthGate({ onAuthenticated }: AuthGateProps) {
  const [tab, setTab] = useState<GateTab>('signin');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmedEmail = email.trim();

    if (!isValidAuthEmail(trimmedEmail)) {
      setError('Please enter a valid email address (or demo email abc.gmail.com).');
      return;
    }

    if (password.trim().length < 4) {
      setError('Please enter a password or passcode (at least 4 characters).');
      return;
    }

    if (tab === 'signup' && fullName.trim().length < 2) {
      setError('Please enter your full name to create an account.');
      return;
    }

    setError(null);

    // Signing in with the demo email attaches Acme Studio (Owner) context.
    if (
      tab === 'signin' &&
      trimmedEmail.toLowerCase() === DEMO_USER_PROFILE.email.toLowerCase()
    ) {
      onAuthenticated(createDemoAuthUser(), DEMO_USER_PROFILE.orgId);
      return;
    }

    const user: AuthUser = {
      id: `user-${Date.now()}`,
      email: trimmedEmail,
      displayName:
        tab === 'signup' && fullName.trim()
          ? fullName.trim()
          : deriveDisplayName(trimmedEmail),
      provider: 'email',
      role: 'agency_pm',
      orgName: 'Personal (Freelance)',
      orgRoleLabel: 'Owner',
      defaultPreset: 'web_app',
      createdAt: new Date().toISOString(),
      onboardingComplete: true,
    };

    onAuthenticated(user, 'org-personal');
  };

  const handleDemoSignIn = () => {
    setError(null);
    onAuthenticated(createDemoAuthUser(), DEMO_USER_PROFILE.orgId);
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-paper px-4 py-10 text-ink sm:px-6">
      <div className="grid w-full max-w-4xl grid-cols-1 overflow-hidden rounded-2xl border border-border-stone bg-surface shadow-[0_10px_40px_rgba(27,27,24,0.08)] md:grid-cols-12">
        {/* Left Side: Sign In / Create Account Form */}
        <section
          aria-labelledby="auth-gate-heading"
          className="flex flex-col justify-between p-7 sm:p-9 md:col-span-7"
        >
          <div className="space-y-5">
            {/* Brand Wordmark */}
            <div className="flex items-center gap-2.5">
              <span
                className="flex h-8 w-8 items-center justify-center rounded-md bg-brand text-white"
                aria-hidden="true"
              >
                <FileText className="h-4 w-4" />
              </span>
              <span className="font-serif text-[22px] font-bold tracking-tight text-ink">
                BriefReady
              </span>
              <span className="rounded border border-border-stone bg-well px-1.5 py-0.5 font-mono text-[10px] font-semibold text-ink-muted">
                REV 1.0
              </span>
            </div>

            <div className="space-y-1">
              <h1
                id="auth-gate-heading"
                className="font-serif text-2xl font-bold tracking-tight text-ink"
              >
                {tab === 'signin'
                  ? 'Sign in to your workspace'
                  : 'Create your BriefReady account'}
              </h1>
              <p className="text-xs leading-relaxed text-ink-muted">
                Review quote-anchored briefs, flag ambiguous scope, and manage
                printable agreements inside your organization.
              </p>
            </div>

            {/* Sign In / Create Account Tabs */}
            <div
              className="inline-flex rounded-lg border border-border-stone bg-well p-1"
              role="tablist"
              aria-label="Authentication mode"
            >
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'signin'}
                onClick={() => {
                  setTab('signin');
                  setError(null);
                }}
                className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  tab === 'signin'
                    ? 'bg-surface text-ink shadow-xs'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'signup'}
                onClick={() => {
                  setTab('signup');
                  setError(null);
                }}
                className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  tab === 'signup'
                    ? 'bg-surface text-ink shadow-xs'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                Create Account
              </button>
            </div>

            {/* Prominent Demo User Sign-In Card */}
            <div className="rounded-xl border border-confirmed-border/75 bg-confirmed-bg/55 p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-confirmed">
                    <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    Demo User Credentials
                  </div>
                  <dl className="grid grid-cols-[auto_1fr] gap-x-2.5 gap-y-0.5 font-mono text-[11px] text-ink">
                    <dt className="text-ink-subtle">Name:</dt>
                    <dd className="font-semibold">
                      {DEMO_USER_PROFILE.displayName}
                    </dd>
                    <dt className="text-ink-subtle">Email:</dt>
                    <dd className="font-semibold">{DEMO_USER_PROFILE.email}</dd>
                    <dt className="text-ink-subtle">Org:</dt>
                    <dd className="font-semibold">
                      {DEMO_USER_PROFILE.orgName} ({DEMO_USER_PROFILE.orgRoleLabel})
                    </dd>
                  </dl>
                </div>

                <button
                  type="button"
                  onClick={handleDemoSignIn}
                  data-testid="demo-user-signin-btn"
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-brand px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-brand-hover"
                >
                  Demo User Sign-In
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Divider */}
            <div className="flex items-center gap-3 text-[11px] font-medium text-ink-subtle">
              <span className="h-px flex-1 bg-border-stone" />
              <span>or continue with credentials</span>
              <span className="h-px flex-1 bg-border-stone" />
            </div>

            {/* Form */}
            <form onSubmit={handleSubmit} className="space-y-3" noValidate>
              {tab === 'signup' && (
                <div className="space-y-1">
                  <label
                    htmlFor="gate-fullname"
                    className="text-xs font-semibold text-ink"
                  >
                    Full name
                  </label>
                  <input
                    id="gate-fullname"
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g., Michael Johnson"
                    autoComplete="name"
                    className="w-full rounded-lg border border-border-strong bg-surface px-3 py-2 text-sm text-ink placeholder:text-ink-subtle focus:border-brand focus:outline-none"
                  />
                </div>
              )}

              <div className="space-y-1">
                <label
                  htmlFor="gate-email"
                  className="text-xs font-semibold text-ink"
                >
                  Email
                </label>
                <div className="relative">
                  <Mail
                    className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-ink-subtle"
                    aria-hidden="true"
                  />
                  <input
                    id="gate-email"
                    type="text"
                    inputMode="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@company.com or abc.gmail.com"
                    autoComplete="email"
                    className="w-full rounded-lg border border-border-strong bg-surface py-2 pr-3 pl-9 text-sm text-ink placeholder:text-ink-subtle focus:border-brand focus:outline-none"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="gate-password"
                  className="text-xs font-semibold text-ink"
                >
                  Password / Passcode
                </label>
                <div className="relative">
                  <Lock
                    className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-ink-subtle"
                    aria-hidden="true"
                  />
                  <input
                    id="gate-password"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={
                      tab === 'signin'
                        ? 'Enter password (4+ chars)'
                        : 'Create a passcode (4+ chars)'
                    }
                    autoComplete={
                      tab === 'signin' ? 'current-password' : 'new-password'
                    }
                    className="w-full rounded-lg border border-border-strong bg-surface py-2 pr-3 pl-9 text-sm text-ink placeholder:text-ink-subtle focus:border-brand focus:outline-none"
                  />
                </div>
              </div>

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
                className="w-full rounded-lg border border-brand bg-surface px-4 py-2.5 text-xs font-semibold text-brand transition-colors hover:bg-brand hover:text-white"
              >
                {tab === 'signin' ? 'Sign In' : 'Create Account'}
              </button>
            </form>
          </div>

          <p className="mt-5 flex items-center gap-1.5 font-mono text-[10.5px] text-ink-subtle">
            <Lock className="h-3 w-3 shrink-0 text-confirmed" aria-hidden="true" />
            <span>
              Local browser auth only · session persisted in localStorage
            </span>
          </p>
        </section>

        {/* Right Side: Editorial Quote-Anchoring Preview Panel */}
        <aside
          aria-label="BriefReady workspace preview"
          className="hidden flex-col justify-between border-l border-border-stone bg-[#faf9f5] p-8 md:col-span-5 md:flex"
        >
          <div className="space-y-5">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10.5px] font-semibold uppercase tracking-wider text-ink-subtle">
                Quote-Anchored Review
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-confirmed-border/70 bg-confirmed-bg px-2 py-0.5 font-mono text-[10px] font-semibold text-confirmed">
                <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                Verified
              </span>
            </div>

            <div className="space-y-3.5 rounded-xl border border-border-stone bg-surface p-5 shadow-xs">
              <div className="flex items-center gap-2 text-xs font-semibold text-ink">
                <Building2 className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
                Acme Studio · Client Intake Brief
              </div>

              <p className="text-[13px] leading-7 text-ink-muted">
                &ldquo;We need intake ready before{' '}
                <mark className="mark-confirmed font-medium text-ink">
                  Oakridge clinic opens in Q3
                </mark>
                , with a{' '}
                <mark className="mark-vague font-medium text-ink">
                  clean modern look
                </mark>{' '}
                aligned to our guidelines.&rdquo;
              </p>

              <div className="space-y-1.5 rounded-lg border border-unclear-border/70 bg-well p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full border border-unclear-border/70 bg-unclear-bg px-2 py-0.5 text-[10px] font-semibold text-unclear">
                    <HelpCircle className="h-3 w-3" aria-hidden="true" />
                    Unclear
                  </span>
                  <span className="rounded border border-missing-border/70 bg-missing-bg px-2 py-0.5 text-[10px] font-semibold text-missing">
                    To be confirmed
                  </span>
                </div>
                <p className="font-mono text-[11px] text-ink">
                  &ldquo;clean modern look&rdquo;
                </p>
              </div>
            </div>

            <ul className="space-y-2 text-xs text-ink-muted">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-confirmed" aria-hidden="true" />
                Every claim anchored to an exact verbatim substring
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-confirmed" aria-hidden="true" />
                Unsettled scope slots default to To be confirmed
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-confirmed" aria-hidden="true" />
                Printable A4 Service Agreements built in
              </li>
            </ul>
          </div>

          <div className="mt-6 flex items-center gap-2 rounded-lg border border-border-stone bg-surface px-3 py-2 font-mono text-[11px] text-confirmed">
            <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Zero hallucinations · client messages stay local</span>
          </div>
        </aside>
      </div>
    </div>
  );
}
