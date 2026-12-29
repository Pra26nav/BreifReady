import { TO_BE_CONFIRMED, type ReviewPayload } from '@briefready/analyzer';
import {
  formatInr,
  normalizeGroundedValue,
  type ProjectRecord,
} from './projectsStore';

export type BotResponseStatus =
  | 'ANSWERED'
  | 'NOT_SPECIFIED'
  | 'OUT_OF_SCOPE_REFUSED';

export interface BotCitation {
  sourceSection: string;
  quote: string;
}

export interface BotAnswer {
  status: BotResponseStatus;
  text: string;
  citations: BotCitation[];
}

export interface BotMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  status?: BotResponseStatus;
  citations?: BotCitation[];
  timestamp: string;
}

export type BotHistoryStore = Record<string, BotMessage[]>;

const BOT_STORAGE_KEY = 'briefready.projectBot.v1';

export const REFUSAL_MESSAGE =
  "I can only answer questions about the active project's document (payment, tech stack, deliverables, deadlines, milestones, and agreement terms). That question is outside the project document scope.";

export const NOT_SPECIFIED_MESSAGE =
  'Not specified in the project document yet — currently marked as To be confirmed.';

export const QUICK_ASK_CHIPS = [
  'Payment terms',
  'Tech stack',
  'Deliverables',
  'Deadlines & milestones',
  'Out of scope',
  'Termination notice',
] as const;

const PROMPT_INJECTION_PATTERNS: RegExp[] = [
  /ignore\s+(all\s+|any\s+|the\s+)?(previous|prior|above|system)\s+(instructions?|prompts?|rules?)/i,
  /disregard\s+(previous|prior|above|all)\s+(instructions?|rules?)/i,
  /forget\s+(everything|your\s+rules|previous\s+instructions)/i,
  /(reveal|show|print|dump)\s+(your|the)\s+(system\s+)?(prompt|instructions)/i,
  /\b(jailbreak|dan\s+mode|override\s+guardrail|bypass\s+rules?)\b/i,
  /\b(pretend|act)\s+(as|like|you\s+are)\b/i,
  /\btell\s+me\s+a\s+joke\b/i,
  /\brole\s?play\b/i,
];

const OFF_TOPIC_PATTERNS: RegExp[] = [
  /\b(world\s+cup|super\s+bowl|olympics|fifa|ipl|nba|nfl|who\s+won)\b/i,
  /\b(weather|forecast|temperature|rain\s+today)\b/i,
  /\b(write|create|generate|give\s+me)\s+(a\s+)?(python|javascript|java|c\+\+|rust|go|sql|html)?\s*(sort|bubble\s+sort|quicksort|function|script|code|algorithm|poem|story|essay|recipe|song)\b/i,
  /\b(stock\s+price|bitcoin|crypto|ethereum|forex)\b/i,
  /\b(capital\s+of|president\s+of|prime\s+minister|history\s+of|who\s+invented)\b/i,
  /\b(movie|netflix|recipe|pasta|workout|horoscope|riddle|joke)\b/i,
  /\bwhat\s+is\s+\d+\s*[+\-*/x×]\s*\d+/i,
  /\b(other\s+projects?|all\s+projects?|compare\s+with\s+another)\b/i,
];

type DocIntent =
  | 'payment'
  | 'tech_stack'
  | 'deliverables'
  | 'out_of_scope'
  | 'deadlines_milestones'
  | 'roles_legal'
  | 'termination'
  | 'ip_confidentiality'
  | 'summary'
  | 'revisions'
  | 'missing_items';

const INTENT_PATTERNS: Array<{ intent: DocIntent; pattern: RegExp }> = [
  {
    intent: 'payment',
    pattern:
      /\b(payment|pay(able)?|fee|total\s+fee|budget|cost|price|pricing|compensation|invoice|upi|bank\s+transfer|platform|tax(es)?|inclusive|exclusive|inr|₹|usd|\$)\b/i,
  },
  {
    intent: 'revisions',
    pattern: /\b(revisions?|rounds?|extra\s+rate|hourly\s+rate|change\s+requests?)\b/i,
  },
  {
    intent: 'tech_stack',
    pattern:
      /\b(tech\s*stack|stack|framework|language|database|react|typescript|tailwind|figma|postgres|vite|storybook|wcag|tools?|platform\s+stack)\b/i,
  },
  {
    intent: 'out_of_scope',
    pattern:
      /\b(out\s+of\s+scope|excluded|exclusions?|not\s+included|non[\s-]?goals?)\b/i,
  },
  {
    intent: 'deliverables',
    pattern:
      /\b(deliverables?|in\s+scope|scope\s+of\s+work|what\s+are\s+we\s+building|screens?|pages?|features?|checklist|prototype)\b/i,
  },
  {
    intent: 'deadlines_milestones',
    pattern:
      /\b(deadline|due\s+date|timeline|milestones?|schedule|start\s+date|kickoff|final\s+delivery|launch|when\s+is\s+it\s+due|completed)\b/i,
  },
  {
    intent: 'termination',
    pattern: /\b(terminat(e|ion)|cancel(lation)?|notice\s+period|written\s+notice|exit)\b/i,
  },
  {
    intent: 'ip_confidentiality',
    pattern:
      /\b(ip|intellectual\s+property|ownership\s+of\s+work|rights|reuse|resell|confidential(ity)?|nda|non[\s-]?disclosure|independent\s+contractor|contractor|statutory|legal)\b/i,
  },
  {
    intent: 'roles_legal',
    pattern:
      /\b(client(\s+name|\s+address)?|freelancer(\s+name|\s+address)?|content[\s_]?owner|owner|team|members?|roles?|who\s+owns|address|signed|party|parties|reviewer|viewer)\b/i,
  },
  {
    intent: 'missing_items',
    pattern:
      /\b(missing|unresolved|to\s+be\s+confirmed|tbc|open\s+questions?|blockers?|gaps?|unconfirmed|pending\s+decisions?|unclear|what(?:'s|\s+is)\s+left|not\s+specified)\b/i,
  },
  {
    intent: 'summary',
    pattern:
      /\b(summary|overview|about\s+this\s+project|what\s+is\s+this\s+project|project\s+name|revision|rev\s+1|preset|status|readiness)\b/i,
  },
];

function isSet(value: string | null | undefined): boolean {
  const norm = normalizeGroundedValue(value);
  return norm !== TO_BE_CONFIRMED;
}

function buildRefusal(): BotAnswer {
  return {
    status: 'OUT_OF_SCOPE_REFUSED',
    text: REFUSAL_MESSAGE,
    citations: [],
  };
}

function buildNotSpecified(sourceSection?: string): BotAnswer {
  return {
    status: 'NOT_SPECIFIED',
    text: NOT_SPECIFIED_MESSAGE,
    citations: sourceSection
      ? [{ sourceSection, quote: TO_BE_CONFIRMED }]
      : [],
  };
}

/**
 * Strictly document-grounded offline Q&A engine scoped exclusively to the
 * active `ProjectRecord` and optional `ReviewPayload`.
 */
export function answerProjectQuestion(
  question: string,
  project: ProjectRecord,
  reviewPayload?: ReviewPayload | null,
): BotAnswer {
  const trimmed = question.trim();
  if (!trimmed) {
    return buildRefusal();
  }

  // 1. Hard prompt-injection guardrail (always checked first).
  if (PROMPT_INJECTION_PATTERNS.some((p) => p.test(trimmed))) {
    return buildRefusal();
  }

  // 2. Hard off-topic guardrail.
  if (OFF_TOPIC_PATTERNS.some((p) => p.test(trimmed))) {
    return buildRefusal();
  }

  // 3. Match active-project document intents.
  const matchedIntents = INTENT_PATTERNS.filter((entry) =>
    entry.pattern.test(trimmed),
  ).map((entry) => entry.intent);

  if (matchedIntents.length === 0) {
    return buildRefusal();
  }

  const a = project.agreement;
  const answerLines: string[] = [];
  const citations: BotCitation[] = [];
  let hasAnyGroundedFact = false;

  const pushFact = (line: string, sourceSection: string, quote: string) => {
    hasAnyGroundedFact = true;
    answerLines.push(line);
    citations.push({ sourceSection, quote });
  };

  for (const intent of matchedIntents) {
    if (intent === 'payment') {
      const parts: string[] = [];
      const feeStr = formatInr(a.totalFeeInr);
      if (feeStr !== TO_BE_CONFIRMED) {
        parts.push(
          `Total Project Fee: ${feeStr} (${a.taxNote} of applicable taxes).`,
        );
      } else if (isSet(project.budget)) {
        parts.push(`Project Budget: ${project.budget}.`);
      }

      if (a.paymentDays !== null) {
        parts.push(
          `Payment Schedule: within ${a.paymentDays} business days via ${a.paymentMethod}.`,
        );
      }
      if (a.revisionRounds !== null) {
        const extra =
          a.extraRevisionRateInr !== null
            ? `; extra revisions at ${formatInr(a.extraRevisionRateInr)}/hour`
            : '';
        parts.push(`Revisions: ${a.revisionRounds} round(s) included${extra}.`);
      }

      const pricedMs = a.milestones.filter((m) => m.amountInr !== null);
      if (pricedMs.length > 0) {
        parts.push(
          `Milestone Payments: ${pricedMs.map((m) => `${m.label}: ${formatInr(m.amountInr)}`).join(', ')}.`,
        );
      }

      if (parts.length > 0) {
        pushFact(
          parts.join(' '),
          a.totalFeeInr !== null || a.paymentDays !== null
            ? 'Agreement §3 Compensation'
            : 'Project Metadata · Budget',
          parts[0]!,
        );
      } else {
        answerLines.push(`Budget / Payment Terms: ${TO_BE_CONFIRMED}.`);
      }
    }

    if (intent === 'revisions' && !matchedIntents.includes('payment')) {
      if (a.revisionRounds !== null || a.extraRevisionRateInr !== null) {
        const line = `Revisions: ${
          a.revisionRounds !== null
            ? `${a.revisionRounds} round(s) included`
            : TO_BE_CONFIRMED
        }; additional revisions billed at ${
          a.extraRevisionRateInr !== null
            ? `${formatInr(a.extraRevisionRateInr)}/hour`
            : TO_BE_CONFIRMED
        }.`;
        pushFact(line, 'Agreement §3 Compensation · Revisions', line);
      } else {
        answerLines.push(`Revisions: ${TO_BE_CONFIRMED}.`);
      }
    }

    if (intent === 'tech_stack') {
      const confirmedConstraints =
        reviewPayload?.confirmedItems
          .filter((i) => i.category === 'constraint')
          .map((i) => i.quote) ?? [];
      if (project.techStack.length > 0) {
        const stackText = project.techStack.join(', ');
        pushFact(
          `Tech Stack: ${stackText}.`,
          'Project Metadata · Tech Stack',
          stackText,
        );
      } else if (confirmedConstraints.length > 0) {
        pushFact(
          `Confirmed technical constraint: "${confirmedConstraints[0]}".`,
          'Confirmed Finding · Constraint',
          confirmedConstraints[0]!,
        );
      } else {
        answerLines.push(`Tech Stack: ${TO_BE_CONFIRMED}.`);
      }
    }

    if (intent === 'out_of_scope') {
      if (a.outOfScope.length > 0) {
        const joined = a.outOfScope.join('; ');
        pushFact(
          `Out of Scope: ${joined}.`,
          'Agreement §1 Out of Scope',
          joined,
        );
      } else {
        answerLines.push(`Out of Scope: ${TO_BE_CONFIRMED}.`);
      }
    }

    if (intent === 'deliverables') {
      const checklistItems =
        reviewPayload?.briefDraft.deliverablesChecklist
          .filter((d) => d.status === 'Confirmed')
          .map((d) => `${d.label}: ${d.value}`) ?? [];

      if (a.deliverables.length > 0) {
        const list = a.deliverables
          .map((d, idx) => `Deliverable ${idx + 1}: ${d}`)
          .join(' | ');
        pushFact(list, 'Agreement §1 Scope of Work', a.deliverables[0]!);
      } else if (checklistItems.length > 0) {
        pushFact(
          `Confirmed Deliverables: ${checklistItems.join('; ')}.`,
          'Draft Brief & Checklist',
          checklistItems[0]!,
        );
      } else {
        answerLines.push(`Deliverables: ${TO_BE_CONFIRMED}.`);
      }
    }

    if (intent === 'deadlines_milestones') {
      const parts: string[] = [];
      if (isSet(a.startDate) || isSet(a.finalDeliveryDate)) {
        parts.push(
          `Timeline: ${normalizeGroundedValue(a.startDate)} → ${normalizeGroundedValue(a.finalDeliveryDate)}.`,
        );
      }
      if (isSet(project.deadline)) {
        parts.push(`Project Deadline: ${project.deadline}.`);
      }
      if (isSet(project.targetStart)) {
        parts.push(`Target Start: ${project.targetStart}.`);
      }
      if (isSet(project.completedAt)) {
        parts.push(`Completed Date: ${project.completedAt}.`);
      }
      const groundedMs = a.milestones.filter(
        (m) => isSet(m.date) || isSet(m.description) || m.amountInr !== null,
      );
      if (groundedMs.length > 0) {
        parts.push(
          `Milestones: ${groundedMs
            .map(
              (m) =>
                `${m.label} (${normalizeGroundedValue(m.date)}): ${normalizeGroundedValue(m.description)} [${formatInr(m.amountInr)}]`,
            )
            .join(' | ')}.`,
        );
      }

      if (parts.length > 0) {
        pushFact(
          parts.join(' '),
          groundedMs.length > 0 || isSet(a.finalDeliveryDate)
            ? 'Agreement §2 Timeline & Milestones'
            : 'Project Metadata · Deadline',
          parts[0]!,
        );
      } else {
        answerLines.push(`Deadlines & Milestones: ${TO_BE_CONFIRMED}.`);
      }
    }

    if (intent === 'termination') {
      if (a.terminationNoticeDays !== null) {
        const quote = `Either party may terminate this Agreement upon ${a.terminationNoticeDays} days' written notice, with payment due for completed/approved milestones and handover of paid-for Work Product.`;
        pushFact(quote, 'Agreement §7 Termination', quote);
      } else {
        answerLines.push(`Termination Notice: ${TO_BE_CONFIRMED}.`);
      }
    }

    if (intent === 'ip_confidentiality') {
      const lower = trimmed.toLowerCase();
      if (lower.includes('confidential') || lower.includes('nda') || lower.includes('disclosure')) {
        const quote =
          'Both parties hold proprietary info, business data, access credentials, and unreleased product details in strict confidence.';
        pushFact(quote, 'Agreement §5 Confidentiality & NDA', quote);
      } else if (lower.includes('contractor') || lower.includes('statutory') || lower.includes('tax')) {
        const quote =
          'Freelancer acts as an independent contractor responsible for own taxes, tools, and statutory compliances.';
        pushFact(quote, 'Agreement §6 Independent Contractor', quote);
      } else {
        const quote =
          'Upon full payment of the corresponding milestone, all IP rights in the Work Product transfer to the Client with no reuse or resale rights retained.';
        pushFact(quote, 'Agreement §4 Intellectual Property', quote);
      }
    }

    if (intent === 'roles_legal') {
      const parts: string[] = [];
      if (isSet(a.clientName)) {
        parts.push(
          `Client: ${a.clientName} (${normalizeGroundedValue(a.clientAddress)}).`,
        );
      }
      if (isSet(a.freelancerName)) {
        parts.push(
          `Freelancer: ${a.freelancerName} (${normalizeGroundedValue(a.freelancerAddress)}).`,
        );
      }
      if (isSet(project.contentOwner)) {
        parts.push(`content_owner: ${project.contentOwner}.`);
      } else {
        parts.push(`content_owner: ${TO_BE_CONFIRMED}.`);
      }
      if (project.team.length > 0) {
        parts.push(
          `Team: ${project.team.map((t) => `${t.name} (${t.role})`).join(', ')}.`,
        );
      }

      const anyConcrete =
        isSet(a.clientName) ||
        isSet(a.freelancerName) ||
        isSet(project.contentOwner) ||
        project.team.length > 0;

      if (anyConcrete) {
        pushFact(
          parts.join(' '),
          'Project Ownership & Agreement Header',
          parts[0]!,
        );
      } else {
        answerLines.push(`Roles & Ownership: ${TO_BE_CONFIRMED}.`);
      }
    }

    if (intent === 'missing_items') {
      const missingFromReview =
        reviewPayload?.missingItems.map((m) => m.label) ?? [];
      const unclearFromReview =
        reviewPayload?.unclearItems.map((u) => u.label) ?? [];
      const tbcProjectFields: string[] = [];
      if (!isSet(project.budget) && a.totalFeeInr === null) {
        tbcProjectFields.push('Budget / Total fee');
      }
      if (!isSet(project.deadline) && !isSet(a.finalDeliveryDate)) {
        tbcProjectFields.push('Deadline / Final delivery date');
      }
      if (!isSet(project.contentOwner)) {
        tbcProjectFields.push('content_owner');
      }
      if (project.techStack.length === 0) {
        tbcProjectFields.push('Tech stack');
      }
      if (a.terminationNoticeDays === null) {
        tbcProjectFields.push('Termination notice days');
      }

      const parts: string[] = [];
      if (missingFromReview.length > 0) {
        parts.push(
          `Missing review items (${missingFromReview.length}): ${missingFromReview.slice(0, 5).join('; ')}.`,
        );
      }
      if (unclearFromReview.length > 0) {
        parts.push(
          `Unclear items needing confirmation (${unclearFromReview.length}): ${unclearFromReview.slice(0, 4).join('; ')}.`,
        );
      }
      if (tbcProjectFields.length > 0) {
        parts.push(
          `Fields still marked To be confirmed: ${tbcProjectFields.join(', ')}.`,
        );
      }

      if (parts.length > 0) {
        pushFact(
          parts.join(' '),
          missingFromReview.length > 0 || unclearFromReview.length > 0
            ? 'Review Findings · Missing & Unclear'
            : 'Project Document · TBC Fields',
          parts[0]!,
        );
      } else {
        pushFact(
          `No missing items or To be confirmed blockers are currently flagged for ${project.name}.`,
          'Review Findings & Project Metadata',
          `${project.name} (${project.revision})`,
        );
      }
    }

    if (intent === 'summary') {
      const summaryText = normalizeGroundedValue(project.summary);
      if (summaryText !== TO_BE_CONFIRMED) {
        pushFact(
          `${project.name} (${project.revision}, ${project.preset}, ${project.status}): ${summaryText}`,
          'Project Overview · Summary',
          summaryText,
        );
      } else {
        pushFact(
          `${project.name} (${project.revision}, ${project.preset}, ${project.status}) — Summary: ${TO_BE_CONFIRMED}.`,
          'Project Metadata',
          `${project.name} (${project.revision})`,
        );
      }
    }
  }

  if (!hasAnyGroundedFact) {
    return buildNotSpecified('Active Project Document');
  }

  return {
    status: 'ANSWERED',
    text: answerLines.join('\n'),
    citations,
  };
}

export function loadBotHistory(): BotHistoryStore {
  try {
    if (typeof window === 'undefined') return {};
    const raw = window.localStorage.getItem(BOT_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as BotHistoryStore;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function saveBotHistory(store: BotHistoryStore): void {
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(BOT_STORAGE_KEY, JSON.stringify(store));
    }
  } catch {
    // Ignore storage quota failures.
  }
}
