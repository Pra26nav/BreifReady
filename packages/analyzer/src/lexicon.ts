import type { VagueFlag } from './schemas.js';

export interface LexiconEntry {
  /** Canonical term reported on VagueFlag.term */
  term: string;
  /** Word-boundary regex matching exact surface forms in raw text. */
  pattern: RegExp;
  /** Concrete explanation of why this term introduces scope or acceptance risk. */
  whyRisky: string;
  /** Concrete follow-up question to resolve the ambiguity with the client. */
  clarifyingQuestion: string;
  /** Core terms requested in the BriefReady deterministic baseline lexicon. */
  core: boolean;
}

/**
 * Deterministic vague-word lexicon run as pass 1 before rule extraction.
 * Every match records the exact surface `quote` and UTF-16 code unit offsets
 * `[startOffset, endOffset)` directly against the unmodified raw input.
 */
export const VAGUE_LEXICON: LexiconEntry[] = [
  {
    term: 'modern',
    pattern: /\bmodern\b/gi,
    whyRisky:
      'Aesthetic label with no visual benchmark. Different stakeholders interpret "modern" as minimalist, glassmorphic, brutalist, or dense SaaS—causing subjective redesign loops.',
    clarifyingQuestion:
      'Which 2–3 reference products or websites reflect the exact visual direction you mean by "modern"?',
    core: true,
  },
  {
    term: 'simple',
    pattern: /\bsimple\b/gi,
    whyRisky:
      'Masks hidden workflow or integration complexity. Often used to minimize feature scope before edge cases, permissions, and states are enumerated.',
    clarifyingQuestion:
      'Which specific steps or features must be excluded from v1 to keep this "simple"?',
    core: true,
  },
  {
    term: 'ASAP',
    pattern: /\basap\b/gi,
    whyRisky:
      'Non-binding urgency without a calendar date, milestone, or launch blocker. Invites schedule conflict and unbudgeted rush work.',
    clarifyingQuestion:
      'What exact calendar date is required instead of "ASAP", and what business event drives that deadline?',
    core: true,
  },
  {
    term: 'quickly',
    pattern: /\bquickly\b/gi,
    whyRisky:
      'Unbounded speed or timeline promise without a target duration, latency budget, or calendar date. Leads to mismatched delivery expectations.',
    clarifyingQuestion:
      'What exact calendar date or measurable speed target replaces "quickly"?',
    core: true,
  },
  {
    term: 'clean',
    pattern: /\bclean\b/gi,
    whyRisky:
      'Subjective design and code-quality descriptor with no testable acceptance criteria (spacing, density, lint rules, or accessibility bar).',
    clarifyingQuestion:
      'Does "clean" refer to visual whitespace/layout density, design-system compliance, or code quality standards?',
    core: true,
  },
  {
    term: 'scalable',
    pattern: /\bscalable\b/gi,
    whyRisky:
      'Unbounded architecture requirement. Can mean 500 users or 5 million, multi-tenant isolation, or global CDN—dramatically changing cost and timeline.',
    clarifyingQuestion:
      'What concrete volume (users, records, requests/sec, or pages) should "scalable" cover over the next 12 months?',
    core: true,
  },
  {
    term: 'user-friendly',
    pattern: /\buser[\s-]friendly\b/gi,
    whyRisky:
      'Unmeasurable usability goal. Without target personas, task benchmarks, or accessibility criteria, sign-off becomes opinion-based.',
    clarifyingQuestion:
      'Who is the primary user persona, and what accessibility standard or core task completion test defines "user-friendly"?',
    core: true,
  },
];

/**
 * Deterministic lexicon pass: finds every occurrence of vague words in `rawText`,
 * sorted by `startOffset` ascending, preserving exact casing and character offsets.
 */
export function runVagueLexiconPass(rawText: string): VagueFlag[] {
  const flags: VagueFlag[] = [];

  for (const entry of VAGUE_LEXICON) {
    // Clone RegExp per call so `lastIndex` state never leaks across calls.
    const regex = new RegExp(entry.pattern.source, entry.pattern.flags);
    let match: RegExpExecArray | null;

    while ((match = regex.exec(rawText)) !== null) {
      const quote = match[0];
      const startOffset = match.index;
      const endOffset = startOffset + quote.length;

      // Safety guard against zero-length matches.
      if (quote.length === 0) {
        regex.lastIndex += 1;
        continue;
      }

      flags.push({
        term: entry.term,
        quote,
        startOffset,
        endOffset,
        whyRisky: entry.whyRisky,
      });
    }
  }

  flags.sort((a, b) => a.startOffset - b.startOffset || a.endOffset - b.endOffset);
  return flags;
}

export function getLexiconEntry(term: string): LexiconEntry | undefined {
  return VAGUE_LEXICON.find(
    (entry) => entry.term.toLowerCase() === term.toLowerCase(),
  );
}
