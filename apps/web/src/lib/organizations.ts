import { analyzeBrief, type RolePreset, type VagueFlag } from '@briefready/analyzer';
import { SAMPLE_REQUESTS } from './samples';

export interface CustomVagueTerm {
  id: string;
  term: string;
  whyRisky: string;
}

export type OrgRole = 'Owner' | 'Reviewer' | 'Viewer';

export const ORG_ROLES: OrgRole[] = ['Owner', 'Reviewer', 'Viewer'];

export const ORG_BADGE_COLORS = [
  { id: 'forest', label: 'Forest', hex: '#1e3d1c' },
  { id: 'olive', label: 'Olive', hex: '#3d5b2a' },
  { id: 'terracotta', label: 'Terracotta', hex: '#8a4224' },
  { id: 'slate', label: 'Slate', hex: '#3f443e' },
] as const;

export interface OrgInvite {
  id: string;
  email: string;
  role: OrgRole;
  status: 'Active' | 'Invited';
}

export interface BriefRecord {
  id: string;
  orgId: string;
  title: string;
  revisionNumber: number; // 0 => REV 1.0, 1 => REV 1.1
  preset: RolePreset;
  sourceText: string;
  senderMeta: string;
  updatedAt: string;
  verifiedCount: number;
  checkedCount: number;
  missingCount: number;
  unclearCount: number;
  confirmedCount: number;
  sampleId: 'northside' | 'vague' | 'partial' | 'clear' | null;
}

export interface Organization {
  id: string;
  name: string;
  initials: string;
  badgeColor: string;
  defaultPreset: RolePreset;
  invites: OrgInvite[];
  customVagueTerms?: CustomVagueTerm[];
  createdAt: string;
}

/**
 * Scans unmodified `rawText` for organization-specific custom vague terms,
 * returning verified `VagueFlag` spans that merge directly into the workspace.
 */
export function scanCustomVagueTerms(
  rawText: string,
  customTerms: readonly CustomVagueTerm[],
  existingFlags: readonly VagueFlag[],
): VagueFlag[] {
  if (!rawText || customTerms.length === 0) return [];
  const added: VagueFlag[] = [];

  for (const entry of customTerms) {
    const clean = entry.term.trim();
    if (!clean) continue;
    const escaped = clean.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`\\b${escaped}\\b`, 'gi');
    let match: RegExpExecArray | null;
    while ((match = regex.exec(rawText)) !== null) {
      const quote = match[0];
      const startOffset = match.index;
      const endOffset = startOffset + quote.length;
      const overlaps =
        existingFlags.some(
          (f) => f.startOffset === startOffset && f.endOffset === endOffset,
        ) ||
        added.some(
          (f) => f.startOffset === startOffset && f.endOffset === endOffset,
        );
      if (overlaps) continue;
      added.push({
        term: clean,
        quote,
        startOffset,
        endOffset,
        whyRisky:
          entry.whyRisky.trim() ||
          `Flagged by custom workspace lexicon rule for "${clean}".`,
      });
    }
  }

  return added;
}

export interface WorkspaceStore {
  organizations: Organization[];
  briefs: BriefRecord[];
  activeOrgId: string;
  activeBriefId: string | null;
}

const WORKSPACE_STORAGE_KEY = 'briefready.workspaces.v1';

export function formatRevision(revisionNumber: number): string {
  return `REV 1.${revisionNumber}`;
}

export function deriveOrgInitials(name: string): string {
  const words = name
    .replace(/[^a-zA-Z0-9\s]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return 'OR';
  if (words.length === 1) return words[0]!.slice(0, 2).toUpperCase();
  return `${words[0]![0] ?? ''}${words[1]![0] ?? ''}`.toUpperCase();
}

export function formatRelativeTime(isoDate: string): string {
  const ts = Date.parse(isoDate);
  if (Number.isNaN(ts)) return 'Recently';
  const diffMs = Date.now() - ts;
  const diffMin = Math.floor(diffMs / 60_000);
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
  return new Date(ts).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function makeSeedBrief(args: {
  id: string;
  orgId: string;
  sampleId: 'northside' | 'vague' | 'partial' | 'clear';
  titleFallback: string;
  preset: RolePreset;
  updatedAt: string;
}): BriefRecord {
  const sample = SAMPLE_REQUESTS.find((s) => s.id === args.sampleId)!;
  const analysis = analyzeBrief(sample.text, args.preset);
  const confirmedCount = analysis.extractedItems.filter(
    (i) => i.status === 'Confirmed',
  ).length;
  const unclearCount = analysis.extractedItems.filter(
    (i) => i.status === 'Unclear',
  ).length;
  const missingCount = analysis.extractedItems.filter(
    (i) => i.status === 'Missing',
  ).length;

  return {
    id: args.id,
    orgId: args.orgId,
    title:
      analysis.briefDraft.projectTitle === 'To be confirmed'
        ? args.titleFallback
        : analysis.briefDraft.projectTitle,
    revisionNumber: 0,
    preset: args.preset,
    sourceText: sample.text,
    senderMeta: sample.senderMeta,
    updatedAt: args.updatedAt,
    verifiedCount: analysis.verification.validCount,
    checkedCount: analysis.verification.checkedCount,
    missingCount,
    unclearCount,
    confirmedCount,
    sampleId: args.sampleId,
  };
}

export function createSeedWorkspaceStore(): WorkspaceStore {
  const now = Date.now();
  const hoursAgo = (h: number) => new Date(now - h * 3_600_000).toISOString();

  const personalOrg: Organization = {
    id: 'org-personal',
    name: 'Personal (Freelance)',
    initials: 'PF',
    badgeColor: '#1e3d1c',
    defaultPreset: 'design_sprint',
    invites: [
      {
        id: 'inv-personal-1',
        email: 'you@freelance.local',
        role: 'Owner',
        status: 'Active',
      },
    ],
    createdAt: hoursAgo(72),
  };

  const acmeOrg: Organization = {
    id: 'org-acme',
    name: 'Acme Studio',
    initials: 'AS',
    badgeColor: '#3d5b2a',
    defaultPreset: 'web_app',
    invites: [
      {
        id: 'inv-acme-1',
        email: 'maya@acmestudio.example',
        role: 'Owner',
        status: 'Active',
      },
      {
        id: 'inv-acme-2',
        email: 'elena@acmestudio.example',
        role: 'Reviewer',
        status: 'Active',
      },
      {
        id: 'inv-acme-3',
        email: 'jordan@acmestudio.example',
        role: 'Viewer',
        status: 'Invited',
      },
    ],
    createdAt: hoursAgo(240),
  };

  const briefs: BriefRecord[] = [
    makeSeedBrief({
      id: 'brief-northside',
      orgId: 'org-personal',
      sampleId: 'northside',
      titleFallback: 'Northside Clinic Patient Intake Portal',
      preset: 'design_sprint',
      updatedAt: hoursAgo(2),
    }),
    makeSeedBrief({
      id: 'brief-client-portal',
      orgId: 'org-personal',
      sampleId: 'partial',
      titleFallback: 'Client Portal v1',
      preset: 'web_app',
      updatedAt: hoursAgo(28),
    }),
    makeSeedBrief({
      id: 'brief-northwind',
      orgId: 'org-acme',
      sampleId: 'clear',
      titleFallback: 'Northwind Partner Portal',
      preset: 'web_app',
      updatedAt: hoursAgo(5),
    }),
    makeSeedBrief({
      id: 'brief-startup-site',
      orgId: 'org-acme',
      sampleId: 'vague',
      titleFallback: 'Startup Marketing Site',
      preset: 'landing_page',
      updatedAt: hoursAgo(50),
    }),
  ];

  return {
    organizations: [personalOrg, acmeOrg],
    briefs,
    activeOrgId: personalOrg.id,
    activeBriefId: 'brief-northside',
  };
}

export function loadWorkspaceStore(): WorkspaceStore {
  try {
    if (typeof window === 'undefined') return createSeedWorkspaceStore();
    const raw = window.localStorage.getItem(WORKSPACE_STORAGE_KEY);
    if (!raw) return createSeedWorkspaceStore();
    const parsed = JSON.parse(raw) as Partial<WorkspaceStore>;
    if (
      Array.isArray(parsed.organizations) &&
      parsed.organizations.length > 0 &&
      Array.isArray(parsed.briefs) &&
      typeof parsed.activeOrgId === 'string'
    ) {
      return parsed as WorkspaceStore;
    }
    return createSeedWorkspaceStore();
  } catch {
    return createSeedWorkspaceStore();
  }
}

export function saveWorkspaceStore(store: WorkspaceStore): void {
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(WORKSPACE_STORAGE_KEY, JSON.stringify(store));
    }
  } catch {
    // Ignore storage quota or privacy mode errors.
  }
}
