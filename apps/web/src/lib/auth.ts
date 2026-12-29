import type { RolePreset } from '@briefready/analyzer';

export type AuthProvider =
  | 'email'
  | 'magic_link'
  | 'google'
  | 'meta'
  | 'microsoft'
  | 'github';

export type UserRole = 'designer' | 'developer' | 'agency_pm' | 'founder';

export interface UserRoleOption {
  id: UserRole;
  label: string;
  suggestedPreset: RolePreset;
}

export const USER_ROLE_OPTIONS: UserRoleOption[] = [
  { id: 'developer', label: 'Developer', suggestedPreset: 'web_app' },
  { id: 'designer', label: 'Product Designer', suggestedPreset: 'design_sprint' },
  { id: 'agency_pm', label: 'Agency / PM', suggestedPreset: 'landing_page' },
  { id: 'founder', label: 'Founder', suggestedPreset: 'web_app' },
];

export type GatedAction =
  | 'save_brief'
  | 'reingest'
  | 'share_export'
  | 'copy_markdown'
  | 'copy_plain_text';

export interface AuthUser {
  id: string;
  identifier?: string;
  email: string;
  displayName: string;
  provider: AuthProvider;
  role: UserRole;
  orgName?: string;
  orgRoleLabel?: 'Owner' | 'Reviewer' | 'Viewer';
  defaultPreset: RolePreset;
  createdAt: string;
  onboardingComplete: boolean;
}

export const DEMO_USER_PROFILE = {
  id: 'user-demo-pranav-sharma',
  identifier: 'USR-PRANAV-046',
  displayName: 'Pranav Sharma',
  email: '24sharmap_2@rbunagpur.in',
  passcode: 'briefready-demo',
  orgId: 'org-acme',
  orgName: 'Acme Studio',
  orgRoleLabel: 'Owner' as const,
  role: 'developer' as UserRole,
  defaultPreset: 'web_app' as RolePreset,
};

export function createDemoAuthUser(): AuthUser {
  return {
    id: DEMO_USER_PROFILE.id,
    identifier: DEMO_USER_PROFILE.identifier,
    email: DEMO_USER_PROFILE.email,
    displayName: DEMO_USER_PROFILE.displayName,
    provider: 'email',
    role: DEMO_USER_PROFILE.role,
    orgName: DEMO_USER_PROFILE.orgName,
    orgRoleLabel: DEMO_USER_PROFILE.orgRoleLabel,
    defaultPreset: DEMO_USER_PROFILE.defaultPreset,
    createdAt: new Date().toISOString(),
    onboardingComplete: true,
  };
}

/**
 * Validates standard email addresses and explicitly accepts the configured demo
 * identifier (`24sharmap_2@rbunagpur.in`).
 */
export function isValidAuthEmail(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;
  if (trimmed.toLowerCase() === DEMO_USER_PROFILE.email.toLowerCase()) {
    return true;
  }
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed);
}

export interface SavedBriefSnapshot {
  id: string;
  title: string;
  revision: string;
  preset: RolePreset;
  savedAt: string;
  summary: string;
  scopeCount: number;
  deliverablesCount: number;
  questionsCount: number;
}

const AUTH_STORAGE_KEY = 'briefready.auth.v1';
const PREF_PRESET_KEY = 'briefready.defaultPreset.v1';
const SAVED_BRIEFS_KEY = 'briefready.savedBriefs.v1';

const VALID_PRESETS: readonly RolePreset[] = [
  'web_app',
  'landing_page',
  'design_sprint',
];

function safeGetItem(key: string): string | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage.getItem(key) : null;
  } catch {
    return null;
  }
}

function safeSetItem(key: string, value: string): void {
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(key, value);
    }
  } catch {
    // Ignore storage quota / privacy mode failures.
  }
}

function safeRemoveItem(key: string): void {
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.removeItem(key);
    }
  } catch {
    // Ignore storage failures.
  }
}

export function loadAuthUser(): AuthUser | null {
  const raw = safeGetItem(AUTH_STORAGE_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<AuthUser>;
    if (
      typeof parsed.id === 'string' &&
      typeof parsed.email === 'string' &&
      typeof parsed.displayName === 'string' &&
      typeof parsed.defaultPreset === 'string' &&
      VALID_PRESETS.includes(parsed.defaultPreset as RolePreset)
    ) {
      return parsed as AuthUser;
    }
    return null;
  } catch {
    return null;
  }
}

export function saveAuthUser(user: AuthUser): void {
  safeSetItem(AUTH_STORAGE_KEY, JSON.stringify(user));
  safeSetItem(PREF_PRESET_KEY, user.defaultPreset);
}

export function clearAuthUser(): void {
  safeRemoveItem(AUTH_STORAGE_KEY);
}

export function loadDefaultPreset(): RolePreset | null {
  const raw = safeGetItem(PREF_PRESET_KEY);
  if (raw && VALID_PRESETS.includes(raw as RolePreset)) {
    return raw as RolePreset;
  }
  return null;
}

export function saveDefaultPreset(preset: RolePreset): void {
  safeSetItem(PREF_PRESET_KEY, preset);
}

export function loadSavedBriefs(): SavedBriefSnapshot[] {
  const raw = safeGetItem(SAVED_BRIEFS_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SavedBriefSnapshot[]) : [];
  } catch {
    return [];
  }
}

export function saveBriefSnapshot(
  snapshot: SavedBriefSnapshot,
): SavedBriefSnapshot[] {
  const existing = loadSavedBriefs();
  const next = [snapshot, ...existing.filter((b) => b.id !== snapshot.id)].slice(
    0,
    20,
  );
  safeSetItem(SAVED_BRIEFS_KEY, JSON.stringify(next));
  return next;
}

export function deriveDisplayName(email: string): string {
  const local = email.split('@')[0] ?? 'Member';
  const cleaned = local.replace(/[._-]+/g, ' ').trim();
  if (!cleaned) return 'Member';
  return cleaned
    .split(/\s+/)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

export function getGatedActionCopy(action: GatedAction | null): {
  title: string;
  subtitle: string;
} {
  switch (action) {
    case 'save_brief':
      return {
        title: 'Save this brief to your workspace',
        subtitle:
          'Create a free demo account to save snapshots, track revisions, and keep your default role preset.',
      };
    case 'reingest':
      return {
        title: 'Sign in to re-ingest a client reply',
        subtitle:
          'Create a free demo account to merge follow-up replies, preserve manual edits, and log revision history.',
      };
    case 'share_export':
    case 'copy_markdown':
    case 'copy_plain_text':
      return {
        title: 'Sign in to share & export your brief',
        subtitle:
          'Create a free demo account to copy client-ready Markdown, plain text, or download the brief.',
      };
    default:
      return {
        title: 'Sign in to BriefReady',
        subtitle:
          'Try everything first — sign up only when you want to save, re-ingest replies, or share/export.',
      };
  }
}
