import { TO_BE_CONFIRMED, type RolePreset } from '@briefready/analyzer';
import type { OrgRole } from './organizations';

export type ProjectGroup = 'live' | 'enrolled';

export type ProjectStatus =
  | 'Active'
  | 'Verified'
  | 'Missing'
  | 'In Review'
  | 'Draft';

export interface ProjectTeamMember {
  id: string;
  name: string;
  email: string;
  role: OrgRole;
  initials: string;
}

export interface CanonicalDecisionReadiness {
  pages: boolean;
  features: boolean;
  content_owner: boolean;
  deadline: boolean;
  definition_of_done: boolean;
}

/**
 * Typed project record powering the collapsible sidebar and `/projects/:projectId` page.
 * Unset `budget`, `deadline`, `contentOwner`, or `summary` values default strictly to
 * `"To be confirmed"` — matching BriefReady's anti-hallucination rule.
 */
export interface ProjectRecord {
  id: string;
  name: string;
  group: ProjectGroup;
  status: ProjectStatus;
  client: string;
  budget: string;
  deadline: string;
  techStack: string[];
  preset: RolePreset;
  revision: string;
  summary: string;
  contentOwner: string;
  team: ProjectTeamMember[];
  readinessScore: number;
  decisions: CanonicalDecisionReadiness;
  linkedBriefId: string | null;
}

export function normalizeGroundedValue(
  value: string | null | undefined,
): string {
  const trimmed = value?.trim() ?? '';
  return trimmed.length > 0 ? trimmed : TO_BE_CONFIRMED;
}

export function buildProjectPath(projectId: string): string {
  return `/projects/${encodeURIComponent(projectId)}`;
}

export function parseProjectIdFromPath(pathname: string): string | null {
  const match = /^\/projects\/([^/?#]+)\/?$/i.exec(pathname);
  if (!match || !match[1]) return null;
  try {
    return decodeURIComponent(match[1]);
  } catch {
    return match[1];
  }
}

export function getProjectById(
  projectId: string | null | undefined,
  projects: readonly ProjectRecord[] = SEED_PROJECTS,
): ProjectRecord | null {
  if (!projectId) return null;
  return projects.find((project) => project.id === projectId) ?? null;
}

export const SEED_PROJECTS: ProjectRecord[] = [
  // Live Projects
  {
    id: 'northside-clinic-intake',
    name: 'Northside Clinic Patient Intake Portal',
    group: 'live',
    status: 'Active',
    client: 'Northside Clinic · Personal (Freelance)',
    budget: TO_BE_CONFIRMED,
    deadline: TO_BE_CONFIRMED,
    techStack: [],
    preset: 'design_sprint',
    revision: 'REV 1.0',
    summary:
      'HIPAA-friendly patient intake portal tied to the Oakridge clinic opening in Q3. Phase 1 focuses on clickable prototypes and user-tested intake screens covering demographics, insurance card photos, and consent signatures.',
    contentOwner: TO_BE_CONFIRMED,
    team: [
      {
        id: 'tm-nc-1',
        name: 'Dr. Elena Vance',
        email: 'elena.vance@northside.example',
        role: 'Owner',
        initials: 'EV',
      },
      {
        id: 'tm-nc-2',
        name: 'You (Freelance)',
        email: 'you@freelance.local',
        role: 'Reviewer',
        initials: 'YF',
      },
    ],
    readinessScore: 54,
    decisions: {
      pages: true,
      features: true,
      content_owner: false,
      deadline: false,
      definition_of_done: true,
    },
    linkedBriefId: 'brief-northside',
  },
  {
    id: 'client-portal-v1',
    name: 'Client Portal v1',
    group: 'live',
    status: 'Missing',
    client: 'Account Ops · Personal (Freelance)',
    budget: '$18,000',
    deadline: 'May 15',
    techStack: ['React'],
    preset: 'web_app',
    revision: 'REV 1.0',
    summary:
      'Web portal replacing manual spreadsheet emails for account managers. Includes login flow, active projects dashboard, and CSV export on desktop and tablet.',
    contentOwner: TO_BE_CONFIRMED,
    team: [
      {
        id: 'tm-cp-1',
        name: 'Account Ops Lead',
        email: 'ops@clientportal.example',
        role: 'Owner',
        initials: 'AO',
      },
      {
        id: 'tm-cp-2',
        name: 'You (Freelance)',
        email: 'you@freelance.local',
        role: 'Owner',
        initials: 'YF',
      },
    ],
    readinessScore: 68,
    decisions: {
      pages: true,
      features: true,
      content_owner: false,
      deadline: true,
      definition_of_done: false,
    },
    linkedBriefId: 'brief-client-portal',
  },
  {
    id: 'northwind-partner-portal',
    name: 'Northwind Partner Portal',
    group: 'live',
    status: 'Verified',
    client: 'Northwind · Acme Studio',
    budget: '$24,000',
    deadline: '2027-02-26',
    techStack: ['React', 'TypeScript', 'REST API', 'Postgres'],
    preset: 'web_app',
    revision: 'REV 1.0',
    summary:
      'Partner web application for 40 reps to view assigned deals and download monthly statements, with SSO authentication, role permissions, WCAG 2.1 AA compliance, and staged QA sign-off.',
    contentOwner: 'Maya Patel',
    team: [
      {
        id: 'tm-nw-1',
        name: 'Maya Patel',
        email: 'maya@acmestudio.example',
        role: 'Owner',
        initials: 'MP',
      },
      {
        id: 'tm-nw-2',
        name: 'Elena Vance',
        email: 'elena@acmestudio.example',
        role: 'Reviewer',
        initials: 'EV',
      },
      {
        id: 'tm-nw-3',
        name: 'Jordan Lee',
        email: 'jordan@acmestudio.example',
        role: 'Viewer',
        initials: 'JL',
      },
    ],
    readinessScore: 100,
    decisions: {
      pages: true,
      features: true,
      content_owner: true,
      deadline: true,
      definition_of_done: true,
    },
    linkedBriefId: 'brief-northwind',
  },

  // Enrolled Projects
  {
    id: 'startup-marketing-site',
    name: 'Startup Marketing Site',
    group: 'enrolled',
    status: 'Missing',
    client: 'Seed Startup · Acme Studio',
    budget: TO_BE_CONFIRMED,
    deadline: TO_BE_CONFIRMED,
    techStack: [],
    preset: 'landing_page',
    revision: 'REV 1.0',
    summary: TO_BE_CONFIRMED,
    contentOwner: TO_BE_CONFIRMED,
    team: [
      {
        id: 'tm-sm-1',
        name: 'Startup Founder',
        email: 'founder@seedstartup.example',
        role: 'Owner',
        initials: 'SF',
      },
      {
        id: 'tm-sm-2',
        name: 'Maya Patel',
        email: 'maya@acmestudio.example',
        role: 'Reviewer',
        initials: 'MP',
      },
    ],
    readinessScore: 15,
    decisions: {
      pages: false,
      features: false,
      content_owner: false,
      deadline: false,
      definition_of_done: false,
    },
    linkedBriefId: 'brief-startup-site',
  },
  {
    id: 'oakridge-sms-reminders',
    name: 'Oakridge SMS Reminder Flow',
    group: 'enrolled',
    status: 'In Review',
    client: 'Northside Clinic',
    budget: TO_BE_CONFIRMED,
    deadline: TO_BE_CONFIRMED,
    techStack: ['Figma'],
    preset: 'design_sprint',
    revision: 'REV 1.0',
    summary:
      'Mobile-first SMS reminder journey linking patients straight into their pre-visit intake check-in without requiring account creation.',
    contentOwner: 'Dr. Elena Vance',
    team: [
      {
        id: 'tm-os-1',
        name: 'Dr. Elena Vance',
        email: 'elena.vance@northside.example',
        role: 'Owner',
        initials: 'EV',
      },
      {
        id: 'tm-os-2',
        name: 'Clinic Operations',
        email: 'ops@northside.example',
        role: 'Viewer',
        initials: 'CO',
      },
    ],
    readinessScore: 60,
    decisions: {
      pages: true,
      features: false,
      content_owner: true,
      deadline: false,
      definition_of_done: false,
    },
    linkedBriefId: null,
  },
  {
    id: 'harbor-design-system',
    name: 'Harbor Design System Audit',
    group: 'enrolled',
    status: 'Active',
    client: 'Harbor Co.',
    budget: '$14,500',
    deadline: '2027-03-15',
    techStack: ['React', 'Tailwind CSS', 'TypeScript', 'Storybook'],
    preset: 'web_app',
    revision: 'REV 1.0',
    summary:
      'Component token audit and accessible primitives documentation covering buttons, dialogs, forms, and high-contrast status badges.',
    contentOwner: 'Jordan Lee',
    team: [
      {
        id: 'tm-hd-1',
        name: 'Jordan Lee',
        email: 'jordan@harbor.example',
        role: 'Owner',
        initials: 'JL',
      },
      {
        id: 'tm-hd-2',
        name: 'You (Reviewer)',
        email: 'you@freelance.local',
        role: 'Reviewer',
        initials: 'YR',
      },
    ],
    readinessScore: 84,
    decisions: {
      pages: true,
      features: true,
      content_owner: true,
      deadline: true,
      definition_of_done: false,
    },
    linkedBriefId: null,
  },
];
