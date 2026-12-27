import type { RolePreset } from '@briefready/analyzer';

export interface SampleRequest {
  id: 'northside' | 'vague' | 'partial' | 'clear';
  label: string;
  senderMeta: string;
  description: string;
  defaultPreset: RolePreset;
  text: string;
}

export const SAMPLE_REQUESTS: SampleRequest[] = [
  {
    id: 'northside',
    label: 'Northside Clinic',
    senderMeta: 'From: Dr. Elena Vance · Dec 26, 2026 · 09:14',
    description: 'Patient intake portal email matching the Stitch Audit Workspace reference.',
    defaultPreset: 'design_sprint',
    text: `Subject: Northside Clinic Patient Intake Portal

Hi team — following up on our call. We need a HIPAA-friendly patient intake portal ready before our Oakridge clinic opens in Q3. Right now patients fill out paper clipboards and our front desk re-types everything.

Patients should be able to submit demographics, insurance card photos, and consent signatures before arriving. Ideally it has a fast mobile experience since most patients open the link from SMS reminders.

Design-wise, we want a clean modern look that matches our existing Northside Clinic brand guidelines PDF. We also need to sync intake data with our EHR system so nurses don't copy-paste.

For this first phase, let's focus on clickable prototypes and user-tested intake screens so our clinical board can sign off before engineering starts.

Best,
Dr. Elena Vance, Medical Director`,
  },
  {
    id: 'vague',
    label: 'Vague request',
    senderMeta: 'From: Startup Founder · Dec 27, 2026 · 08:02',
    description: 'Short "build a modern site quickly" message with multiple ambiguities.',
    defaultPreset: 'landing_page',
    text: `Hey, can you build a modern site quickly for our new startup? Keep it really simple, clean, and user-friendly. It also needs to be scalable down the road. We need it live ASAP — let's jump on a call later to figure out the rest.`,
  },
  {
    id: 'partial',
    label: 'Partial email',
    senderMeta: 'From: Account Ops Lead · Dec 24, 2026 · 14:35',
    description: 'Mid-clarity client email with some concrete items and key missing decisions.',
    defaultPreset: 'web_app',
    text: `Subject: Client Portal v1

Hi team,
We need a clean client portal built ASAP so account managers stop emailing spreadsheets. Keep it simple and user-friendly for non-technical clients, and make sure it is scalable for future accounts.

For v1 we need a login flow, a dashboard showing active projects, and CSV export. It must use React and work on desktop and tablet. Our budget is $18,000 and we want to share a preview before May 15.

Can you handle the frontend and basic docs? We'll send sample CSV files next week.`,
  },
  {
    id: 'clear',
    label: 'Clearer spec',
    senderMeta: 'From: Maya Patel · Dec 22, 2026 · 11:20',
    description: 'Grounded brief with explicit pages, features, owner, deadline, and sign-off criteria.',
    defaultPreset: 'web_app',
    text: `Project: Northwind Partner Portal

Goal: Build a React and TypeScript web application for 40 partner reps to view assigned deals and download monthly statements.

Pages in scope:
- Login page (email + SSO)
- Deals dashboard page with status filter and search
- Monthly statements page with CSV export
- Account settings page

Features & API:
- Authentication with role-based permissions (Admin and Rep)
- REST API integration with existing Postgres reporting service
- CSV export for filtered deals and statements

Constraints & timeline:
- Fixed budget: $24,000
- Must meet WCAG 2.1 AA accessibility on desktop and tablet breakpoints
- Staging deploy ready for QA on 2027-02-12
- Production deadline: 2027-02-26

Responsibilities:
- Content owner: Maya Patel (our team will deliver final copy, brand assets, and API credentials by 2027-01-18)
- Engineering partner handles frontend build, automated tests, staging deployment, and handoff documentation

Definition of done:
- All unit tests passing, staging sign-off from Maya Patel, WCAG AA audit complete, and handoff docs delivered.`,
  },
];
