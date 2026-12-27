import type { ExtractedItem, VagueFlag } from './schemas.js';
import { verifyQuoteSubstring } from './verify.js';

export type GroundingLevel = 'high' | 'medium' | 'low' | 'ungrounded';

export interface ItemScore {
  /** 0–100 confidence that this item is accurately grounded and unambiguous. */
  confidence: number;
  /** 0–100 ambiguity risk score based on vague terms, missing evidence, or guard downgrades. */
  ambiguity: number;
  level: GroundingLevel;
  reasons: string[];
}

export interface BriefScoreSummary {
  byItemId: Record<string, ItemScore>;
  overallConfidence: number;
  overallAmbiguity: number;
}

const CONCRETE_SIGNAL_REGEX =
  /(\$\s?\d[\d,]*|\b\d{4}-\d{2}-\d{2}\b|\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+\d{1,2}\b|\bwcag\b|\breact\b|\btypescript\b|\bfigma\b|\bpostgres\b|\brest api\b|\bsso\b|\bcsv export\b|\bcontent owner\b|\bdefinition of done\b|\bsign[\s-]?off\b)/i;

function clamp(n: number): number {
  return Math.max(0, Math.min(100, Math.round(n)));
}

/**
 * Computes deterministic, explainable grounding confidence and ambiguity scores
 * for a single ExtractedItem directly against `rawText` and `vagueFlags`.
 */
export function scoreExtractedItem(
  item: ExtractedItem,
  vagueFlags: readonly VagueFlag[],
  rawText: string,
): ItemScore {
  if (item.status === 'Missing') {
    return {
      confidence: 0,
      ambiguity: 100,
      level: 'ungrounded',
      reasons: ['No verbatim evidence found in source text.'],
    };
  }

  let confidence = item.status === 'Confirmed' ? 82 : 52;
  let ambiguity = item.status === 'Confirmed' ? 14 : 58;
  const reasons: string[] = [];

  const check = verifyQuoteSubstring(
    rawText,
    item.quote,
    item.startOffset,
    item.endOffset,
  );
  if (check.ok) {
    confidence += 10;
    reasons.push('Exact verbatim span verified.');
  } else {
    confidence -= 45;
    ambiguity += 30;
    reasons.push('Span verification failed.');
  }

  const overlappingVague =
    item.startOffset !== null && item.endOffset !== null
      ? vagueFlags.filter(
          (flag) =>
            flag.startOffset >= item.startOffset! &&
            flag.endOffset <= item.endOffset!,
        )
      : [];

  if (overlappingVague.length > 0) {
    const uniqueTerms = Array.from(new Set(overlappingVague.map((f) => f.term)));
    confidence -= Math.min(30, uniqueTerms.length * 10);
    ambiguity += Math.min(38, uniqueTerms.length * 14);
    reasons.push(`Contains vague term(s): ${uniqueTerms.join(', ')}.`);
  }

  if (item.rationale.includes('Guard:')) {
    confidence -= 22;
    ambiguity += 20;
    reasons.push('Downgraded by anti-hallucination guard.');
  }

  if (CONCRETE_SIGNAL_REGEX.test(item.quote)) {
    confidence += 8;
    ambiguity -= 10;
    reasons.push('Contains concrete date, figure, standard, or tech signal.');
  }

  if (item.rationale.includes('Client Reply')) {
    confidence += 4;
    ambiguity -= 6;
    reasons.push('Resolved via client reply follow-up.');
  }

  const finalConfidence = clamp(confidence);
  const finalAmbiguity = clamp(ambiguity);

  let level: GroundingLevel = 'low';
  if (finalConfidence >= 80 && finalAmbiguity <= 25) {
    level = 'high';
  } else if (finalConfidence >= 50) {
    level = 'medium';
  }

  return {
    confidence: finalConfidence,
    ambiguity: finalAmbiguity,
    level,
    reasons,
  };
}

/**
 * Computes item-level and brief-level confidence and ambiguity summaries.
 */
export function computeBriefScores(
  items: readonly ExtractedItem[],
  vagueFlags: readonly VagueFlag[],
  rawText: string,
): BriefScoreSummary {
  const byItemId: Record<string, ItemScore> = {};
  if (items.length === 0) {
    return { byItemId, overallConfidence: 0, overallAmbiguity: 100 };
  }

  let confSum = 0;
  let ambSum = 0;
  for (const item of items) {
    const score = scoreExtractedItem(item, vagueFlags, rawText);
    byItemId[item.id] = score;
    confSum += score.confidence;
    ambSum += score.ambiguity;
  }

  return {
    byItemId,
    overallConfidence: clamp(confSum / items.length),
    overallAmbiguity: clamp(ambSum / items.length),
  };
}
