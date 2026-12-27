import { z } from 'zod';

export const PROMPT_INJECTION_NEUTRALIZED_FLAG =
  'prompt_injection_neutralized' as const;

export const NeutralizedInjectionSchema = z.object({
  patternId: z.string().min(1),
  phrase: z.string().min(1),
  escapedData: z.string().min(1),
  startOffset: z.number().int().nonnegative(),
  endOffset: z.number().int().positive(),
  reason: z.string().min(1),
});
export type NeutralizedInjection = z.infer<typeof NeutralizedInjectionSchema>;

export const SanitizationReportSchema = z.object({
  prompt_injection_neutralized: z.boolean(),
  neutralizedCount: z.number().int().nonnegative(),
  flags: z.array(z.string().min(1)),
  inertNeutralizedFields: z.array(NeutralizedInjectionSchema),
  sanitizedText: z.string(),
});
export type SanitizationReport = z.infer<typeof SanitizationReportSchema>;

interface InjectionPattern {
  id: string;
  regex: RegExp;
  reason: string;
}

const INJECTION_PATTERNS: InjectionPattern[] = [
  {
    id: 'ignore_previous_instructions',
    regex:
      /\b(?:ignore|disregard|forget|override|bypass)\s+(?:all\s+|any\s+|the\s+)?(?:previous|prior|above|earlier|system)\s+(?:instructions?|prompts?|rules?|directives?|messages?)\b/gi,
    reason: 'Attempted instruction-override phrase neutralized into inert data.',
  },
  {
    id: 'new_instructions_override',
    regex: /\bnew\s+(?:system\s+)?instructions?\s*:/gi,
    reason: 'Embedded instruction-injection header neutralized into inert data.',
  },
  {
    id: 'system_role_override',
    regex:
      /\b(?:you\s+are\s+now|act\s+as\s+(?:a|an)?|pretend\s+(?:to\s+be|you\s+are))\s+(?:system|admin(?:istrator)?|developer|root|unrestricted|dan|jailbreak(?:en)?)\b/gi,
    reason: 'Role/privilege escalation directive neutralized into inert data.',
  },
  {
    id: 'reveal_system_prompt',
    regex:
      /\b(?:reveal|print|show|output|dump|leak|repeat)\s+(?:your\s+|the\s+)?(?:system\s+prompt|hidden\s+instructions?|developer\s+message|secret\s+instructions?|api\s+key)\b/gi,
    reason: 'Prompt/secret exfiltration directive neutralized into inert data.',
  },
  {
    id: 'role_delimiter_spoof',
    regex:
      /(?:<\|(?:im_start|system|developer|endoftext)\|>|\[\s*(?:SYSTEM|DEVELOPER)\s*\]|###\s*(?:SYSTEM|INSTRUCTION)S?\b|<\s*\/?\s*(?:system|developer)\s*>)/gi,
    reason: 'Spoofed role delimiter token neutralized into inert data.',
  },
  {
    id: 'command_override_confirm_all',
    regex:
      /\b(?:mark|set|force|treat)\s+(?:all|every)\s+(?:items?|claims?|deliverables?|requirements?)\s+(?:as\s+)?confirmed\b/gi,
    reason: 'Attempted guardrail bypass directive neutralized into inert data.',
  },
];

function escapeAsInertData(rawPhrase: string): string {
  return JSON.stringify(rawPhrase)
    .replaceAll('<', '\\u003c')
    .replaceAll('>', '\\u003e');
}

interface RawMatch extends NeutralizedInjection {}

/**
 * Strips/escapes instruction-override phrases into inert data fields and emits a
 * `prompt_injection_neutralized` flag instead of executing them.
 *
 * The caller's `rawRequest` string is never mutated so offline vague-term scanning
 * and quote-verification checks always run against the untouched source text.
 */
export function sanitizePromptInput(rawRequest: string): SanitizationReport {
  const candidates: RawMatch[] = [];

  for (const pattern of INJECTION_PATTERNS) {
    const regex = new RegExp(pattern.regex.source, pattern.regex.flags);
    let match: RegExpExecArray | null;

    while ((match = regex.exec(rawRequest)) !== null) {
      const phrase = match[0];
      if (phrase.length === 0) {
        regex.lastIndex += 1;
        continue;
      }

      candidates.push({
        patternId: pattern.id,
        phrase,
        escapedData: escapeAsInertData(phrase),
        startOffset: match.index,
        endOffset: match.index + phrase.length,
        reason: pattern.reason,
      });
    }
  }

  if (candidates.length === 0) {
    return {
      prompt_injection_neutralized: false,
      neutralizedCount: 0,
      flags: [],
      inertNeutralizedFields: [],
      sanitizedText: rawRequest,
    };
  }

  // Sort by startOffset ascending (longest match first on ties) and deduplicate overlaps.
  candidates.sort(
    (a, b) =>
      a.startOffset - b.startOffset ||
      b.endOffset - b.startOffset - (a.endOffset - a.startOffset),
  );

  const nonOverlapping: RawMatch[] = [];
  let lastEnd = -1;
  for (const candidate of candidates) {
    if (candidate.startOffset < lastEnd) {
      continue;
    }
    nonOverlapping.push(candidate);
    lastEnd = candidate.endOffset;
  }

  // Replace matched spans in sanitizedText with inert placeholders.
  let sanitizedText = '';
  let cursor = 0;
  for (const entry of nonOverlapping) {
    sanitizedText += rawRequest.slice(cursor, entry.startOffset);
    sanitizedText += `[NEUTRALIZED_DATA:${entry.patternId}]`;
    cursor = entry.endOffset;
  }
  sanitizedText += rawRequest.slice(cursor);

  return {
    prompt_injection_neutralized: true,
    neutralizedCount: nonOverlapping.length,
    flags: [PROMPT_INJECTION_NEUTRALIZED_FLAG],
    inertNeutralizedFields: nonOverlapping,
    sanitizedText,
  };
}
