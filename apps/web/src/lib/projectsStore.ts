import { TO_BE_CONFIRMED, type RolePreset } from '@briefready/analyzer';
import type { OrgRole } from './organizations';

export type ProjectGroup = 'live' | 'enrolled' | 'completed' | 'upcoming';

export type ProjectStatus =
  | 'Active'
  | 'Verified'
  | 'Missing'
  | 'In Review'
  | 'Draft'
  | 'Completed'
  | 'Upcoming';

export type AgreementTaxNote = 'inclusive' | 'exclusive';

export type AgreementPaymentMethod = 'Bank Transfer' | 'UPI' | 'Platform';

export interface AgreementMilestone {
  id: string;
  label: string;
  date: string;
  description: string;
  amountInr: number | null;
}

/**
 * Freelance Service Agreement & Scope of Work data bound to a ProjectRecord.
 * Every unset text field defaults to `"To be confirmed"` and unset numeric
 * values default to `null` (rendered explicitly as `"To be confirmed"`).
 */
export interface ServiceAgreement {
  date: string;
  clientName: string;
  clientAddress: string;
  freelancerName: string;
  freelancerAddress: string;
  deliverables: string[];
  outOfScope: string[];
  startDate: string;
  finalDeliveryDate: string;
  milestones: AgreementMilestone[];
  totalFeeInr: number | null;
  taxNote: AgreementTaxNote;
  paymentDays: number | null;
  paymentMethod: AgreementPaymentMethod;
  revisionRounds: number | null;
  extraRevisionRateInr: number | null;
  terminationNoticeDays: number | null;
}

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
  completedAt?: string;
  targetStart?: string;
  agreement: ServiceAgreement;
}

export function getProjectGroupLabel(group: ProjectGroup): string {
  switch (group) {
    case 'live':
      return 'Live';
    case 'enrolled':
      return 'Enrolled';
    case 'completed':
      return 'History';
    case 'upcoming':
      return 'Watchlist';
  }
}

export function moveProjectToGroup(
  project: ProjectRecord,
  nextGroup: ProjectGroup,
): ProjectRecord {
  if (project.group === nextGroup) return project;

  if (nextGroup === 'completed') {
    return {
      ...project,
      group: 'completed',
      status: 'Completed',
      completedAt:
        project.completedAt && project.completedAt !== TO_BE_CONFIRMED
          ? project.completedAt
          : new Date().toISOString().slice(0, 10),
    };
  }

  if (nextGroup === 'upcoming') {
    return {
      ...project,
      group: 'upcoming',
      status: 'Upcoming',
      targetStart: project.targetStart ?? TO_BE_CONFIRMED,
    };
  }

  return {
    ...project,
    group: nextGroup,
    status: project.readinessScore === 100 ? 'Verified' : 'Active',
  };
}

const PROJECTS_STORAGE_KEY = 'briefready.projects.v1';

export function normalizeGroundedValue(
  value: string | null | undefined,
): string {
  const trimmed = value?.trim() ?? '';
  return trimmed.length > 0 ? trimmed : TO_BE_CONFIRMED;
}

export function formatInr(amount: number | null | undefined): string {
  if (amount === null || amount === undefined || !Number.isFinite(amount)) {
    return TO_BE_CONFIRMED;
  }
  return `₹${new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(amount)}`;
}

export function createEmptyAgreement(overrides: Partial<ServiceAgreement> = {}): ServiceAgreement {
  return {
    date: TO_BE_CONFIRMED,
    clientName: TO_BE_CONFIRMED,
    clientAddress: TO_BE_CONFIRMED,
    freelancerName: TO_BE_CONFIRMED,
    freelancerAddress: TO_BE_CONFIRMED,
    deliverables: [],
    outOfScope: [],
    startDate: TO_BE_CONFIRMED,
    finalDeliveryDate: TO_BE_CONFIRMED,
    milestones: [
      {
        id: 'ms-1',
        label: 'Milestone 1',
        date: TO_BE_CONFIRMED,
        description: TO_BE_CONFIRMED,
        amountInr: null,
      },
      {
        id: 'ms-2',
        label: 'Milestone 2',
        date: TO_BE_CONFIRMED,
        description: TO_BE_CONFIRMED,
        amountInr: null,
      },
      {
        id: 'ms-3',
        label: 'Final Delivery',
        date: TO_BE_CONFIRMED,
        description: TO_BE_CONFIRMED,
        amountInr: null,
      },
    ],
    totalFeeInr: null,
    taxNote: 'exclusive',
    paymentDays: null,
    paymentMethod: 'Bank Transfer',
    revisionRounds: null,
    extraRevisionRateInr: null,
    terminationNoticeDays: null,
    ...overrides,
  };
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

export function formatAgreementAsMarkdown(project: ProjectRecord): string {
  const a = project.agreement;
  const val = (v: string) => normalizeGroundedValue(v);
  const fee = formatInr(a.totalFeeInr);
  const payDays = a.paymentDays !== null ? `${a.paymentDays} business days` : TO_BE_CONFIRMED;
  const revs = a.revisionRounds !== null ? `${a.revisionRounds} round(s)` : TO_BE_CONFIRMED;
  const extraRate =
    a.extraRevisionRateInr !== null
      ? `${formatInr(a.extraRevisionRateInr)}/hour`
      : TO_BE_CONFIRMED;
  const termDays =
    a.terminationNoticeDays !== null ? `${a.terminationNoticeDays} days' written notice` : TO_BE_CONFIRMED;

  const delivLines =
    a.deliverables.length > 0
      ? a.deliverables.map((d, i) => `- **Deliverable ${i + 1}:** ${val(d)}`)
      : [`- **Deliverable 1:** ${TO_BE_CONFIRMED}`, `- **Deliverable 2:** ${TO_BE_CONFIRMED}`];

  const oosLines =
    a.outOfScope.length > 0
      ? a.outOfScope.map((o) => `- ${val(o)}`)
      : [`- ${TO_BE_CONFIRMED}`];

  const msLines = a.milestones.map(
    (m) =>
      `- **${m.label}** (${val(m.date)}): ${val(m.description)} — ${formatInr(m.amountInr)}`,
  );

  return [
    '# FREELANCE SERVICE AGREEMENT & SCOPE OF WORK',
    '',
    `- **Project:** ${project.name} (${project.revision})`,
    `- **Date:** ${val(a.date)}`,
    `- **Client:** ${val(a.clientName)} — ${val(a.clientAddress)}`,
    `- **Freelancer:** ${val(a.freelancerName)} — ${val(a.freelancerAddress)}`,
    '',
    '## 1. Project Overview & Scope of Work',
    ...delivLines,
    '',
    '**Out of Scope:**',
    ...oosLines,
    '',
    '## 2. Timeline & Milestones',
    `- **Engagement Window:** ${val(a.startDate)} → ${val(a.finalDeliveryDate)}`,
    ...msLines,
    '',
    '## 3. Compensation & Payment Terms',
    `- **Total Project Fee:** ${fee} (${a.taxNote} of applicable taxes)`,
    `- **Payment Schedule:** Payable within ${payDays} of invoice via ${a.paymentMethod}`,
    `- **Revisions:** ${revs} included per milestone; additional revisions billed at ${extraRate}`,
    '',
    '## 4. Intellectual Property (IP) Rights',
    'Upon receipt of full and final payment for the corresponding milestone, the Freelancer irrevocably assigns to the Client all right, title, and interest in and to the final Work Product created specifically for that milestone. The Freelancer retains no rights to reuse, resell, or redistribute the Client-specific Work Product without prior written consent.',
    '',
    '## 5. Confidentiality & Non-Disclosure',
    'Both parties agree to hold in strict confidence all proprietary information, business data, access credentials, patient or customer records, and unreleased product details disclosed during the engagement, and not to disclose such information to third parties except as strictly required to perform the Services or comply with applicable law.',
    '',
    '## 6. Independent Contractor Status',
    'The Freelancer acts strictly as an independent contractor and not as an employee, partner, or agent of the Client. The Freelancer is solely responsible for their own taxes, software, hardware, tools, insurance, and statutory compliances.',
    '',
    '## 7. Termination',
    `Either party may terminate this Agreement upon ${termDays}. Upon termination, the Client shall pay for all completed and approved milestones delivered through the termination date, and the Freelancer shall promptly hand over all paid-for Work Product and return or delete Client credentials and confidential materials.`,
    '',
    '## Accepted and Agreed',
    '- **Client:** ______________________ | Name & Title: ' + val(a.clientName) + ' | Date: ____________',
    '- **Freelancer:** __________________ | Name: ' + val(a.freelancerName) + ' | Date: ____________',
    '',
    '_Draft template generated from project details—review with qualified counsel before signing._',
  ].join('\n');
}

export function formatAgreementAsPlainText(project: ProjectRecord): string {
  return formatAgreementAsMarkdown(project)
    .replace(/^#+\s*/gm, '')
    .replace(/\*\*/g, '')
    .replace(/^_(.*)_$/gm, '$1');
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
    agreement: createEmptyAgreement({
      date: 'December 28, 2026',
      clientName: 'Dr. Elena Vance, Northside Clinic',
      clientAddress: '420 Oakridge Medical Pkwy (Sample Draft Address)',
      freelancerName: 'Alex Rivera (Independent Designer)',
      freelancerAddress: 'Indiranagar, Bengaluru 560038 (Sample Draft Address)',
      deliverables: [
        'Clickable mobile-first Figma prototype for patient intake (demographics, insurance card photo capture, and consent signature flow)',
        'Moderated usability testing synthesis report and clinical board sign-off deck aligned to Northside Clinic brand guidelines PDF',
      ],
      outOfScope: [
        'Production frontend/backend engineering and cloud hosting setup',
        'Live EHR API integration and HIPAA formal compliance certification',
        'Final patient-facing copywriting, legal consent language, and photography',
      ],
      startDate: '2027-01-05',
      finalDeliveryDate: '2027-01-26',
      milestones: [
        {
          id: 'nc-ms-1',
          label: 'Milestone 1',
          date: '2027-01-12',
          description: 'Discovery kickoff, intake user flows & low-fidelity wireframes',
          amountInr: 45000,
        },
        {
          id: 'nc-ms-2',
          label: 'Milestone 2',
          date: '2027-01-19',
          description: 'High-fidelity clickable Figma prototype matching brand guidelines',
          amountInr: 55000,
        },
        {
          id: 'nc-ms-3',
          label: 'Final Delivery',
          date: '2027-01-26',
          description: 'Usability test findings, clinical board readout & annotated handoff',
          amountInr: 50000,
        },
      ],
      totalFeeInr: 150000,
      taxNote: 'exclusive',
      paymentDays: 7,
      paymentMethod: 'Bank Transfer',
      revisionRounds: 2,
      extraRevisionRateInr: 2500,
      terminationNoticeDays: 7,
    }),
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
    agreement: createEmptyAgreement({
      clientName: 'Account Ops Lead',
      deliverables: [
        'Login flow and active projects dashboard (React, desktop & tablet)',
        'CSV export module and basic handoff documentation',
      ],
      finalDeliveryDate: 'May 15',
    }),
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
    agreement: createEmptyAgreement({
      clientName: 'Maya Patel, Northwind',
      deliverables: [
        'SSO authentication, role permissions (Admin & Rep), and partner deals dashboard',
        'Monthly statements page with CSV export, WCAG 2.1 AA audit, and staging QA handoff',
      ],
      finalDeliveryDate: '2027-02-26',
    }),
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
    agreement: createEmptyAgreement(),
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
    agreement: createEmptyAgreement({
      clientName: 'Dr. Elena Vance, Northside Clinic',
      deliverables: [
        'Mobile-first SMS reminder UX flow and pre-visit check-in prototype (Figma)',
      ],
    }),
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
    agreement: createEmptyAgreement({
      clientName: 'Jordan Lee, Harbor Co.',
      deliverables: [
        'Component token audit and accessibility findings matrix',
        'Storybook documentation for buttons, dialogs, forms, and status badges',
      ],
      finalDeliveryDate: '2027-03-15',
    }),
  },

  // History (Completed Projects)
  {
    id: 'meridian-booking-widget',
    name: 'Meridian Clinic Booking Widget',
    group: 'completed',
    status: 'Completed',
    client: 'Meridian Health · Acme Studio',
    budget: '$11,500',
    deadline: '2026-11-15',
    completedAt: '2026-11-18',
    techStack: ['React', 'TypeScript', 'Tailwind CSS'],
    preset: 'web_app',
    revision: 'REV 1.4',
    summary:
      'Embedded appointment scheduling widget supporting clinic location selection, slot availability, and SMS confirmation handoff. Completed and signed off by Meridian operations.',
    contentOwner: 'Dr. Nina Rao',
    team: [
      {
        id: 'tm-mb-1',
        name: 'Dr. Nina Rao',
        email: 'nina.rao@meridian.example',
        role: 'Owner',
        initials: 'NR',
      },
      {
        id: 'tm-mb-2',
        name: 'Michael Johnson',
        email: 'abc.gmail.com',
        role: 'Owner',
        initials: 'MJ',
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
    linkedBriefId: null,
    agreement: createEmptyAgreement({
      date: '2026-10-12',
      clientName: 'Dr. Nina Rao, Meridian Health',
      clientAddress: TO_BE_CONFIRMED,
      freelancerName: 'Michael Johnson, Acme Studio',
      freelancerAddress: TO_BE_CONFIRMED,
      deliverables: [
        'Responsive appointment booking widget (React + TypeScript)',
        'QA sign-off and production handoff documentation',
      ],
      startDate: '2026-10-15',
      finalDeliveryDate: '2026-11-15',
      paymentMethod: 'Bank Transfer',
      revisionRounds: 2,
    }),
  },
  {
    id: 'civic-helpdesk-audit',
    name: 'Civic Helpdesk Accessibility Audit',
    group: 'completed',
    status: 'Completed',
    client: 'Civic Services Group',
    budget: TO_BE_CONFIRMED,
    deadline: '2026-10-02',
    completedAt: '2026-10-04',
    techStack: ['Figma', 'WCAG 2.1 AA'],
    preset: 'design_sprint',
    revision: 'REV 1.2',
    summary:
      'Contrast, keyboard focus-order, and screen-reader audit across 6 citizen support portal flows with prioritized remediation notes.',
    contentOwner: TO_BE_CONFIRMED,
    team: [
      {
        id: 'tm-ch-1',
        name: 'Michael Johnson',
        email: 'abc.gmail.com',
        role: 'Reviewer',
        initials: 'MJ',
      },
    ],
    readinessScore: 92,
    decisions: {
      pages: true,
      features: true,
      content_owner: false,
      deadline: true,
      definition_of_done: true,
    },
    linkedBriefId: null,
    agreement: createEmptyAgreement({
      deliverables: [
        'WCAG 2.1 AA accessibility findings deck and remediation checklist',
      ],
      finalDeliveryDate: '2026-10-02',
    }),
  },

  // Watchlist (Upcoming Projects)
  {
    id: 'oakridge-telehealth-v2',
    name: 'Oakridge Telehealth App v2',
    group: 'upcoming',
    status: 'Upcoming',
    client: 'Northside Clinic',
    budget: TO_BE_CONFIRMED,
    deadline: TO_BE_CONFIRMED,
    targetStart: '2027-04-01',
    techStack: [],
    preset: 'web_app',
    revision: 'REV 1.0',
    summary:
      'Planned follow-on phase introducing video consult check-ins, post-visit care summaries, and clinic staff triage views once Phase 1 intake launches.',
    contentOwner: 'Dr. Elena Vance',
    team: [
      {
        id: 'tm-ot-1',
        name: 'Dr. Elena Vance',
        email: 'elena.vance@northside.example',
        role: 'Owner',
        initials: 'EV',
      },
      {
        id: 'tm-ot-2',
        name: 'Michael Johnson',
        email: 'abc.gmail.com',
        role: 'Owner',
        initials: 'MJ',
      },
    ],
    readinessScore: 30,
    decisions: {
      pages: true,
      features: false,
      content_owner: true,
      deadline: false,
      definition_of_done: false,
    },
    linkedBriefId: null,
    agreement: createEmptyAgreement({
      clientName: 'Dr. Elena Vance, Northside Clinic',
      startDate: '2027-04-01',
    }),
  },
  {
    id: 'lumen-pricing-redesign',
    name: 'Lumen Pricing Page Redesign',
    group: 'upcoming',
    status: 'Upcoming',
    client: 'Lumen Labs · Acme Studio',
    budget: '$6,000',
    deadline: TO_BE_CONFIRMED,
    targetStart: TO_BE_CONFIRMED,
    techStack: ['React', 'Vite'],
    preset: 'landing_page',
    revision: 'REV 1.0',
    summary: TO_BE_CONFIRMED,
    contentOwner: TO_BE_CONFIRMED,
    team: [
      {
        id: 'tm-lp-1',
        name: 'Maya Patel',
        email: 'maya@acmestudio.example',
        role: 'Owner',
        initials: 'MP',
      },
      {
        id: 'tm-lp-2',
        name: 'Michael Johnson',
        email: 'abc.gmail.com',
        role: 'Reviewer',
        initials: 'MJ',
      },
    ],
    readinessScore: 40,
    decisions: {
      pages: true,
      features: false,
      content_owner: false,
      deadline: false,
      definition_of_done: false,
    },
    linkedBriefId: null,
    agreement: createEmptyAgreement({
      clientName: 'Lumen Labs',
    }),
  },
];

export function loadProjectsStore(): ProjectRecord[] {
  try {
    if (typeof window === 'undefined') return SEED_PROJECTS;
    const raw = window.localStorage.getItem(PROJECTS_STORAGE_KEY);
    if (!raw) return SEED_PROJECTS;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return SEED_PROJECTS;
    const existing = parsed as ProjectRecord[];
    const existingIds = new Set(existing.map((p) => p.id));
    // Seamlessly append newly seeded History / Watchlist projects without losing saved edits.
    const missingSeeds = SEED_PROJECTS.filter((seed) => !existingIds.has(seed.id));
    return missingSeeds.length > 0 ? [...existing, ...missingSeeds] : existing;
  } catch {
    return SEED_PROJECTS;
  }
}

export function saveProjectsStore(projects: ProjectRecord[]): void {
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(PROJECTS_STORAGE_KEY, JSON.stringify(projects));
    }
  } catch {
    // Ignore storage quota / privacy failures.
  }
}
