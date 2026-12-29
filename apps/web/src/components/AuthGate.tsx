import { useState, type FormEvent } from 'react';
import {
  ArrowRight,
  Code2,
  Eye,
  EyeOff,
  FileCheck2,
  Hash,
  Lock,
  Mail,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import {
  DEMO_USER_PROFILE,
  createDemoAuthUser,
  deriveDisplayName,
  isValidAuthEmail,
  type AuthProvider,
  type AuthUser,
} from '../lib/auth';

type GateMode = 'login' | 'signup';
type SessionRoleChoice = 'freelancer' | 'client';

interface AuthGateProps {
  onAuthenticated: (user: AuthUser, targetOrgId?: string) => void;
}

function GoogleLogo() {
  return (
    <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M21.8 12.23c0-.72-.06-1.42-.19-2.09H12v3.96h5.5a4.7 4.7 0 0 1-2.04 3.08v2.56h3.3c1.93-1.78 3.04-4.4 3.04-7.51Z"
      />
      <path
        fill="#34A853"
        d="M12 22c2.75 0 5.06-.91 6.75-2.46l-3.3-2.56c-.91.61-2.08.97-3.45.97-2.66 0-4.9-1.79-5.71-4.2H2.88v2.64A10 10 0 0 0 12 22Z"
      />
      <path
        fill="#FBBC05"
        d="M6.29 13.75a5.98 5.98 0 0 1 0-3.5V7.61H2.88a10 10 0 0 0 0 8.78l3.41-2.64Z"
      />
      <path
        fill="#EA4335"
        d="M12 6.05c1.5 0 2.84.51 3.9 1.52l2.92-2.92C17.05 2.99 14.74 2 12 2A10 10 0 0 0 2.88 7.61l3.41 2.64c.8-2.41 3.05-4.2 5.71-4.2Z"
      />
    </svg>
  );
}

function MetaLogo() {
  return (
    <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#0866FF"
        d="M6.7 7.2c-2.5 0-4.2 2.4-4.2 5.4 0 2.8 1.4 4.7 3.5 4.7 1.7 0 3.1-1.3 4.6-4.1l1-1.9 1.1 2c1.4 2.7 2.8 4 4.6 4 2.1 0 3.5-1.9 3.5-4.7 0-3-1.7-5.4-4.2-5.4-1.8 0-3.1 1.2-4.6 3.7-1.4-2.5-2.7-3.7-5.3-3.7Zm-.1 2c1.3 0 2.2.8 3.6 3.3-1.3 2.3-2.3 3-3.4 3-1.1 0-1.9-1-1.9-2.8 0-2 .8-3.5 1.7-3.5Zm10.7 0c1 0 1.8 1.5 1.8 3.5 0 1.8-.8 2.8-1.9 2.8-1.1 0-2.1-.7-3.5-3 1.4-2.5 2.4-3.3 3.6-3.3Z"
      />
    </svg>
  );
}

function MicrosoftLogo() {
  return (
    <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <rect x="3" y="3" width="8.5" height="8.5" fill="#F25022" />
      <rect x="12.5" y="3" width="8.5" height="8.5" fill="#7FBA00" />
      <rect x="3" y="12.5" width="8.5" height="8.5" fill="#00A4EF" />
      <rect x="12.5" y="12.5" width="8.5" height="8.5" fill="#FFB900" />
    </svg>
  );
}

export function AuthGate({ onAuthenticated }: AuthGateProps) {
  const [mode, setMode] = useState<GateMode>('login');
  const [identifier, setIdentifier] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [sessionRole, setSessionRole] =
    useState<SessionRoleChoice>('freelancer');
  const [error, setError] = useState<string | null>(null);
  const [demoPopulated, setDemoPopulated] = useState(false);

  const ctaLabel =
    mode === 'login'
      ? sessionRole === 'freelancer'
        ? 'SIGN IN AS FREELANCER'
        : 'SIGN IN AS CLIENT'
      : sessionRole === 'freelancer'
        ? 'CREATE FREELANCER ACCOUNT'
        : 'CREATE CLIENT ACCOUNT';

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmedId = identifier.trim();
    const trimmedEmail = email.trim();

    if (!trimmedId) {
      setError('Please enter your User ID / Identifier (e.g., USR-DEV-2404).');
      return;
    }
    if (!isValidAuthEmail(trimmedEmail)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setError(null);

    if (
      trimmedEmail.toLowerCase() === DEMO_USER_PROFILE.email.toLowerCase() ||
      trimmedId.toUpperCase() === DEMO_USER_PROFILE.identifier
    ) {
      onAuthenticated(
        {
          ...createDemoAuthUser(),
          orgRoleLabel: sessionRole === 'freelancer' ? 'Owner' : 'Reviewer',
        },
        DEMO_USER_PROFILE.orgId,
      );
      return;
    }

    const user: AuthUser = {
      id: `user-${Date.now()}`,
      identifier: trimmedId,
      email: trimmedEmail,
      displayName: deriveDisplayName(trimmedEmail),
      provider: 'email',
      role: sessionRole === 'freelancer' ? 'developer' : 'agency_pm',
      orgName: 'Acme Studio',
      orgRoleLabel: sessionRole === 'freelancer' ? 'Owner' : 'Reviewer',
      defaultPreset: sessionRole === 'freelancer' ? 'web_app' : 'design_sprint',
      createdAt: new Date().toISOString(),
      onboardingComplete: false,
    };

    onAuthenticated(user, 'org-acme');
  };

  const handleOneClickDemo = () => {
    setError(null);
    setIdentifier(DEMO_USER_PROFILE.identifier);
    setEmail(DEMO_USER_PROFILE.email);
    setPassword(DEMO_USER_PROFILE.passcode);
    setSessionRole('freelancer');
    setDemoPopulated(true);

    // Populate visibly for a crisp instant, then sign in seamlessly.
    window.setTimeout(() => {
      onAuthenticated(createDemoAuthUser(), DEMO_USER_PROFILE.orgId);
    }, 180);
  };

  const handleSocialSignIn = (
    provider: Extract<AuthProvider, 'google' | 'meta' | 'microsoft'>,
    label: string,
  ) => {
    setError(null);
    const domain =
      provider === 'google'
        ? 'gmail.example'
        : provider === 'meta'
          ? 'meta.example'
          : 'outlook.example';
    const user: AuthUser = {
      id: `user-${provider}-${Date.now()}`,
      identifier: `USR-${provider.slice(0, 3).toUpperCase()}-104`,
      email: `${sessionRole === 'freelancer' ? 'alex.dev' : 'client.review'}@${domain}`,
      displayName:
        sessionRole === 'freelancer'
          ? `Alex (${label})`
          : `Jordan (${label})`,
      provider,
      role: sessionRole === 'freelancer' ? 'developer' : 'agency_pm',
      orgName: 'Acme Studio',
      orgRoleLabel: sessionRole === 'freelancer' ? 'Owner' : 'Reviewer',
      defaultPreset: sessionRole === 'freelancer' ? 'web_app' : 'design_sprint',
      createdAt: new Date().toISOString(),
      onboardingComplete: false,
    };
    onAuthenticated(user, 'org-acme');
  };

  return (
    <div
      className="flex min-h-screen items-center justify-center px-4 py-10 text-[#1E2E36] sm:px-6"
      style={{
        backgroundColor: '#F6F3EC',
        backgroundImage: 'radial-gradient(#D8D0C1 1px, transparent 1px)',
        backgroundSize: '20px 20px',
      }}
    >
      <main className="w-full max-w-[468px] rounded-2xl border border-[#DFD9CE] bg-[#FAF8F4] p-7 shadow-[0_14px_40px_rgba(30,46,54,0.08)] sm:p-8">
        {/* Centered Header Mark + Wordmark + Uppercase Subtitle */}
        <header className="mb-6 flex flex-col items-center text-center">
          <div
            className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-[#1E4D36] text-white shadow-sm ring-4 ring-[#EBF2EE]"
            aria-hidden="true"
          >
            <div className="relative flex items-center justify-center">
              <FileCheck2 className="h-6 w-6" />
              <ShieldCheck className="absolute -right-1.5 -bottom-1.5 h-3.5 w-3.5 rounded-full bg-[#1E4D36] text-[#B8D7C4]" />
            </div>
          </div>
          <h1 className="font-serif text-[28px] font-bold leading-none tracking-tight text-[#1E2E36]">
            BriefReady
          </h1>
          <p className="mt-2 font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#5A6566]">
            Quote-Anchored Scoping &amp; Milestone Workspace
          </p>
        </header>

        {/* Segmented LOG IN / SIGN UP Pill Switch */}
        <div
          className="mb-5 grid grid-cols-2 rounded-xl border border-[#DFD9CE] bg-[#F1EDE4] p-1"
          role="tablist"
          aria-label="Authentication mode"
        >
          {(
            [
              { id: 'login', label: 'LOG IN' },
              { id: 'signup', label: 'SIGN UP' },
            ] as const
          ).map((item) => {
            const active = mode === item.id;
            return (
              <button
                key={item.id}
                role="tab"
                aria-selected={active}
                type="button"
                onClick={() => {
                  setMode(item.id);
                  setError(null);
                }}
                className={`rounded-lg py-2 font-mono text-[11px] font-bold tracking-[0.1em] transition-all ${
                  active
                    ? 'bg-[#FFFFFF] text-[#1E4D36] shadow-xs ring-1 ring-[#DFD9CE]'
                    : 'text-[#5A6566] hover:text-[#1E2E36]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        {/* Form Inputs */}
        <form onSubmit={handleSubmit} className="space-y-3.5" noValidate>
          {/* User ID / Identifier */}
          <div className="space-y-1">
            <label
              htmlFor="gate-identifier"
              className="block font-mono text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[#2F4858]"
            >
              User ID / Identifier
            </label>
            <div className="relative">
              <input
                id="gate-identifier"
                type="text"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="USR-DEV-2404"
                autoComplete="username"
                className="w-full rounded-lg border border-[#DFD9CE] bg-white py-2.5 pr-10 pl-3.5 font-mono text-[13px] text-[#1E2E36] placeholder:text-[#969D9E] transition-colors focus:border-[#1E4D36] focus:outline-none focus:ring-2 focus:ring-[#1E4D36]/15"
              />
              <Hash
                className="pointer-events-none absolute top-3 right-3 h-4 w-4 text-[#859091]"
                aria-hidden="true"
              />
            </div>
          </div>

          {/* Email Address */}
          <div className="space-y-1">
            <label
              htmlFor="gate-email"
              className="block font-mono text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[#2F4858]"
            >
              Email Address
            </label>
            <div className="relative">
              <input
                id="gate-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@studio.com"
                autoComplete="email"
                className="w-full rounded-lg border border-[#DFD9CE] bg-white py-2.5 pr-10 pl-3.5 text-[13.5px] text-[#1E2E36] placeholder:text-[#969D9E] transition-colors focus:border-[#1E4D36] focus:outline-none focus:ring-2 focus:ring-[#1E4D36]/15"
              />
              <Mail
                className="pointer-events-none absolute top-3 right-3 h-4 w-4 text-[#859091]"
                aria-hidden="true"
              />
            </div>
          </div>

          {/* Password with Show/Hide Eye Toggle */}
          <div className="space-y-1">
            <label
              htmlFor="gate-password"
              className="block font-mono text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[#2F4858]"
            >
              Password
            </label>
            <div className="relative">
              <input
                id="gate-password"
                type={showPassword ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Min. 6 characters"
                autoComplete={
                  mode === 'login' ? 'current-password' : 'new-password'
                }
                className="w-full rounded-lg border border-[#DFD9CE] bg-white py-2.5 pr-10 pl-3.5 text-[13.5px] text-[#1E2E36] placeholder:text-[#969D9E] transition-colors focus:border-[#1E4D36] focus:outline-none focus:ring-2 focus:ring-[#1E4D36]/15"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute top-2 right-2 rounded-md p-1 text-[#5A6566] hover:bg-[#F1EDE4] hover:text-[#1E2E36]"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          {/* Interactive 2-Card Role Lock Selector */}
          <div className="space-y-2 pt-1.5">
            <span className="flex items-center gap-1.5 font-mono text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[#2F4858]">
              <Lock className="h-3 w-3 text-[#1E4D36]" aria-hidden="true" />
              Lock Session Role
            </span>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                aria-pressed={sessionRole === 'freelancer'}
                onClick={() => setSessionRole('freelancer')}
                className={`relative rounded-xl border p-3 text-left transition-all ${
                  sessionRole === 'freelancer'
                    ? 'border-[#1E4D36] bg-[#EBF2EE] ring-1 ring-[#1E4D36]'
                    : 'border-[#DFD9CE] bg-white hover:border-[#2F4858]/50'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <Code2
                    className={`h-4 w-4 ${
                      sessionRole === 'freelancer'
                        ? 'text-[#1E4D36]'
                        : 'text-[#5A6566]'
                    }`}
                    aria-hidden="true"
                  />
                  {sessionRole === 'freelancer' && (
                    <span className="rounded bg-[#1E4D36] px-1.5 py-0.5 font-mono text-[8.5px] font-bold tracking-wider text-white">
                      ACTIVE
                    </span>
                  )}
                </div>
                <p className="mt-2 text-[12px] font-semibold text-[#1E2E36]">
                  Freelancer / Developer
                </p>
                <p className="mt-0.5 text-[10.5px] leading-snug text-[#5A6566]">
                  Scope briefs, review quotes &amp; deliver
                </p>
              </button>

              <button
                type="button"
                aria-pressed={sessionRole === 'client'}
                onClick={() => setSessionRole('client')}
                className={`relative rounded-xl border p-3 text-left transition-all ${
                  sessionRole === 'client'
                    ? 'border-[#1E4D36] bg-[#EBF2EE] ring-1 ring-[#1E4D36]'
                    : 'border-[#DFD9CE] bg-white hover:border-[#2F4858]/50'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <UserCheck
                    className={`h-4 w-4 ${
                      sessionRole === 'client'
                        ? 'text-[#1E4D36]'
                        : 'text-[#5A6566]'
                    }`}
                    aria-hidden="true"
                  />
                  {sessionRole === 'client' && (
                    <span className="rounded bg-[#1E4D36] px-1.5 py-0.5 font-mono text-[8.5px] font-bold tracking-wider text-white">
                      ACTIVE
                    </span>
                  )}
                </div>
                <p className="mt-2 text-[12px] font-semibold text-[#1E2E36]">
                  Client / Reviewer
                </p>
                <p className="mt-0.5 text-[10.5px] leading-snug text-[#5A6566]">
                  Approve milestones &amp; answer questions
                </p>
              </button>
            </div>
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-lg border border-missing-border bg-missing-bg px-3 py-2 text-xs font-medium text-missing"
            >
              {error}
            </p>
          )}

          {/* Prominent Dynamic Primary CTA */}
          <button
            type="submit"
            className="mt-1 flex w-full items-center justify-center gap-2 rounded-xl bg-[#1E4D36] px-4 py-3 font-mono text-[12px] font-bold tracking-[0.06em] text-white shadow-xs transition-colors hover:bg-[#163A28]"
          >
            <span>{ctaLabel}</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </form>

        {/* One-Click Demo Fill & Test */}
        <div className="my-5 flex items-center gap-3">
          <span className="h-px flex-1 bg-[#DFD9CE]" />
          <span className="font-mono text-[9.5px] font-semibold uppercase tracking-[0.12em] text-[#5A6566]">
            One-Click Demo Fill &amp; Test
          </span>
          <span className="h-px flex-1 bg-[#DFD9CE]" />
        </div>

        <button
          type="button"
          data-testid="demo-user-signin-btn"
          onClick={handleOneClickDemo}
          className="flex w-full items-center justify-between gap-3 rounded-xl border border-[#DFD9CE] bg-white px-4 py-2.5 text-left transition-all hover:border-[#1E4D36] hover:bg-[#EBF2EE]"
        >
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-[#1E2E36]">
              <Sparkles className="h-3.5 w-3.5 text-[#1E4D36]" aria-hidden="true" />
              {demoPopulated
                ? 'Signing in as Pranav Sharma…'
                : 'Pranav Sharma · Freelancer / Owner'}
            </p>
            <p className="truncate font-mono text-[10.5px] text-[#5A6566]">
              {DEMO_USER_PROFILE.identifier} · {DEMO_USER_PROFILE.email} ·{' '}
              {DEMO_USER_PROFILE.orgName}
            </p>
          </div>
          <ArrowRight
            className="h-4 w-4 shrink-0 text-[#1E4D36]"
            aria-hidden="true"
          />
        </button>

        {/* Social Sign-In Row: Google, Meta, Microsoft */}
        <div className="my-5 flex items-center gap-3">
          <span className="h-px flex-1 bg-[#DFD9CE]" />
          <span className="font-mono text-[9.5px] font-semibold uppercase tracking-[0.12em] text-[#5A6566]">
            Or Continue With
          </span>
          <span className="h-px flex-1 bg-[#DFD9CE]" />
        </div>

        <div className="grid grid-cols-3 gap-2.5">
          <button
            type="button"
            onClick={() => handleSocialSignIn('google', 'Google')}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#DFD9CE] bg-white px-3 py-2.5 text-xs font-semibold text-[#1E2E36] transition-colors hover:border-[#2F4858] hover:bg-[#F6F3EC]"
          >
            <GoogleLogo />
            <span>Google</span>
          </button>

          <button
            type="button"
            onClick={() => handleSocialSignIn('meta', 'Meta')}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#DFD9CE] bg-white px-3 py-2.5 text-xs font-semibold text-[#1E2E36] transition-colors hover:border-[#2F4858] hover:bg-[#F6F3EC]"
          >
            <MetaLogo />
            <span>Meta</span>
          </button>

          <button
            type="button"
            onClick={() => handleSocialSignIn('microsoft', 'Microsoft')}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#DFD9CE] bg-white px-3 py-2.5 text-xs font-semibold text-[#1E2E36] transition-colors hover:border-[#2F4858] hover:bg-[#F6F3EC]"
          >
            <MicrosoftLogo />
            <span>Microsoft</span>
          </button>
        </div>

        <p className="mt-5 text-center font-mono text-[10px] text-[#5A6566]">
          Local demo auth · persisted in browser localStorage · no external data
          leaves your device.
        </p>
      </main>
    </div>
  );
}
