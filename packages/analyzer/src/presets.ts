import type { RolePreset } from './schemas.js';

export type PresetDecisionKey =
  | 'pages'
  | 'features'
  | 'content_owner'
  | 'deadline'
  | 'definition_of_done';

export type PresetDecisionPriority = 'high' | 'medium' | 'low';

export interface ExpectedDeliverable {
  id: string;
  label: string;
  required: boolean;
  /** Case-insensitive match patterns used in the deterministic extraction pass. */
  patterns: RegExp[];
  questionIfMissing: string;
}

export interface RolePresetConfig {
  id: RolePreset;
  name: string;
  shortLabel: string;
  description: string;
  /** Controls which missing canonical decisions are surfaced first for this role. */
  decisionPriority: Record<PresetDecisionKey, PresetDecisionPriority>;
  decisionPriorityOrder: PresetDecisionKey[];
  expectedDeliverables: ExpectedDeliverable[];
  requiredSlots: Array<{
    field: 'date' | 'constraint' | 'responsibility';
    label: string;
    questionIfMissing: string;
  }>;
  sampleInput: string;
}

export const ROLE_PRESETS: Record<RolePreset, RolePresetConfig> = {
  web_app: {
    id: 'web_app',
    name: 'Web Application',
    shortLabel: 'Web App',
    description:
      'Prioritizes features, deadline, and definition of done for full-stack or SPA builds.',
    decisionPriority: {
      features: 'high',
      deadline: 'high',
      definition_of_done: 'high',
      pages: 'medium',
      content_owner: 'medium',
    },
    decisionPriorityOrder: [
      'features',
      'deadline',
      'definition_of_done',
      'pages',
      'content_owner',
    ],
    expectedDeliverables: [
      {
        id: 'wa-auth',
        label: 'Authentication & user roles',
        required: true,
        patterns: [
          /\b(auth(entication)?|login|sign[\s-]?in|sign[\s-]?up|sso|oauth|user roles?|permissions?)\b/i,
        ],
        questionIfMissing:
          'Does the web app require authentication, SSO, or role-based permissions?',
      },
      {
        id: 'wa-ui',
        label: 'Core screens & responsive UI',
        required: true,
        patterns: [
          /\b(dashboard|screens?|pages?|responsive|ui|interface|portal|admin panel|mobile[\s-]?friendly)\b/i,
        ],
        questionIfMissing:
          'Which core screens and viewports (desktop, tablet, mobile) are in scope for v1?',
      },
      {
        id: 'wa-api',
        label: 'Data model / API integration',
        required: true,
        patterns: [
          /\b(api|database|postgres|supabase|firebase|graphql|rest|backend|csv export|webhook|integration)\b/i,
        ],
        questionIfMissing:
          'Which backend APIs, databases, or third-party integrations are required at launch?',
      },
      {
        id: 'wa-qa',
        label: 'Testing & deployment handoff',
        required: true,
        patterns: [
          /\b(test(ing|s)?|qa|staging|deploy(ment)?|hosting|vercel|aws|handoff|documentation|docs)\b/i,
        ],
        questionIfMissing:
          'What testing, staging environment, and deployment handoff deliverables do you expect?',
      },
    ],
    requiredSlots: [
      {
        field: 'date',
        label: 'Target launch / milestone dates',
        questionIfMissing:
          'What is the target kickoff date, first review milestone, and hard launch deadline?',
      },
      {
        field: 'constraint',
        label: 'Budget or technical constraints',
        questionIfMissing:
          'What is the approved budget range, required tech stack, and browser/compliance floor?',
      },
      {
        field: 'responsibility',
        label: 'Client vs. team responsibilities',
        questionIfMissing:
          'Who owns copy, brand assets, API credentials, QA sign-off, and final hosting?',
      },
    ],
    sampleInput: `Subject: New Client Portal MVP

Hi team,
We need a modern, clean client portal built ASAP so our account managers can stop emailing spreadsheets. Keep it super simple and user-friendly for non-technical customers, and make sure the architecture is scalable for future growth.

For v1 we need a login flow, a dashboard showing active projects, and CSV export. It must use React and work on desktop and tablet. Our budget is $18,000 and we'd love something to show investors by May 15.

We will provide brand colors and sample CSV files next week. Can you handle the frontend, staging deploy, and basic docs?`,
  },

  landing_page: {
    id: 'landing_page',
    name: 'Landing Page',
    shortLabel: 'Landing Page',
    description:
      'Prioritizes pages, content owner, and deadline for marketing and launch pages.',
    decisionPriority: {
      pages: 'high',
      content_owner: 'high',
      deadline: 'high',
      features: 'medium',
      definition_of_done: 'low',
    },
    decisionPriorityOrder: [
      'pages',
      'content_owner',
      'deadline',
      'features',
      'definition_of_done',
    ],
    expectedDeliverables: [
      {
        id: 'lp-wireframe',
        label: 'Page structure & hero section',
        required: true,
        patterns: [
          /\b(wireframe|hero|above the fold|sections?|landing page|homepage|pricing section|faq)\b/i,
        ],
        questionIfMissing:
          'Which specific page sections (hero, social proof, features, pricing, FAQ, CTA) are needed?',
      },
      {
        id: 'lp-copy',
        label: 'Final copywriting & assets',
        required: true,
        patterns: [
          /\b(copy(writing)?|headlines?|brand assets?|images?|photography|illustrations?|videos?|logo)\b/i,
        ],
        questionIfMissing:
          'Who is delivering the final copy, headlines, imagery, and approved brand assets?',
      },
      {
        id: 'lp-responsive',
        label: 'Mobile responsiveness',
        required: true,
        patterns: [/\b(responsive|mobile|tablet|desktop|breakpoints?)\b/i],
        questionIfMissing:
          'Are there specific mobile breakpoints, devices, or accessibility standards (e.g., WCAG AA) to target?',
      },
      {
        id: 'lp-analytics',
        label: 'Analytics, SEO & conversion tracking',
        required: true,
        patterns: [
          /\b(seo|analytics|ga4|plausible|pixel|tracking|meta tags?|lead form|waitlist|newsletter)\b/i,
        ],
        questionIfMissing:
          'Which lead-capture destination, SEO metadata, and analytics events must be wired up at launch?',
      },
    ],
    requiredSlots: [
      {
        field: 'date',
        label: 'Launch date & review checkpoints',
        questionIfMissing:
          'When is the exact campaign launch date and how many revision rounds should we schedule?',
      },
      {
        field: 'constraint',
        label: 'CMS, stack, or budget constraints',
        questionIfMissing:
          'Do you have a preferred platform/CMS, hosting provider, or fixed budget cap?',
      },
      {
        field: 'responsibility',
        label: 'Asset & approval ownership',
        questionIfMissing:
          'Who gives final sign-off on design and copy, and who owns DNS/domain cutover?',
      },
    ],
    sampleInput: `Project: Acme AI Launch Page

Hey! We're launching our beta in 3 weeks and need a modern, clean landing page that feels simple and user-friendly. We want a hero section with a waitlist form, a pricing section, and basic SEO tags. It should be scalable if we add more product pages later.

Budget is around $4,500. Needs to be responsive on mobile. I'll send the logo and draft headlines on Tuesday, and we need the final site live ASAP before the webinar on June 10.`,
  },

  design_sprint: {
    id: 'design_sprint',
    name: 'Design Sprint',
    shortLabel: 'Design Sprint',
    description:
      'Prioritizes deadline and definition of done for focused 1–2 week discovery & prototyping sprints.',
    decisionPriority: {
      deadline: 'high',
      definition_of_done: 'high',
      content_owner: 'medium',
      pages: 'medium',
      features: 'low',
    },
    decisionPriorityOrder: [
      'deadline',
      'definition_of_done',
      'content_owner',
      'pages',
      'features',
    ],
    expectedDeliverables: [
      {
        id: 'ds-discovery',
        label: 'Discovery & problem framing',
        required: true,
        patterns: [
          /\b(workshop|kickoff|discovery|stakeholder|interviews?|research|user flows?|journey map)\b/i,
        ],
        questionIfMissing:
          'Which stakeholders and user research inputs will be part of the discovery kickoff?',
      },
      {
        id: 'ds-prototype',
        label: 'Interactive Figma prototype',
        required: true,
        patterns: [
          /\b(prototype|figma|wireframes?|mockups?|high[\s-]?fidelity|clickable)\b/i,
        ],
        questionIfMissing:
          'Should the prototype be low-fidelity wireframes or a high-fidelity clickable Figma file?',
      },
      {
        id: 'ds-usability',
        label: 'Usability testing sessions',
        required: true,
        patterns: [
          /\b(usability|user test(ing|s)?|feedback sessions?|participants?|validation|interviews?)\b/i,
        ],
        questionIfMissing:
          'How many test participants are expected, and who is responsible for recruiting and scheduling them?',
      },
      {
        id: 'ds-readout',
        label: 'Synthesis readout & recommendations',
        required: true,
        patterns: [
          /\b(readout|summary deck|findings|recommendations?|handoff|next steps|report)\b/i,
        ],
        questionIfMissing:
          'What readout artifact (slide deck, annotated Figma, or engineering backlog) completes the sprint?',
      },
    ],
    requiredSlots: [
      {
        field: 'date',
        label: 'Sprint dates & daily checkpoints',
        questionIfMissing:
          'Which exact calendar days are locked for the sprint kickoff, mid-sprint review, and final readout?',
      },
      {
        field: 'constraint',
        label: 'Scope boundary & budget',
        questionIfMissing:
          'What is the fixed sprint fee and which flows are explicitly out of scope?',
      },
      {
        field: 'responsibility',
        label: 'Participant & decision-maker ownership',
        questionIfMissing:
          'Who is the single decider for scope calls, and who recruits testing participants?',
      },
    ],
    sampleInput: `Project: Onboarding Redesign Sprint

We want to run a quick design sprint to make our onboarding flow clean, modern, and simple. Ideally we get a clickable Figma prototype we can test ASAP because users drop off before completing setup.

Our team will join the kickoff workshop on Monday and recruit 5 beta users for feedback sessions. Fixed budget is $9,000, and the flow should feel user-friendly and scalable across mobile and web.`,
  },
};

export const ROLE_PRESET_LIST: RolePresetConfig[] = [
  ROLE_PRESETS.web_app,
  ROLE_PRESETS.landing_page,
  ROLE_PRESETS.design_sprint,
];
