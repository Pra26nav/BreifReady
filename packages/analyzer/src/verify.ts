import type {
  ExtractedItem,
  GroundingVerification,
  QuoteVerificationFailure,
  VagueFlag,
} from './schemas.js';

/**
 * Strict substring verification: returns true iff `rawText.slice(startOffset, endOffset) === quote`
 * with valid integer bounds inside `rawText`.
 */
export function verifyQuoteSubstring(
  rawText: string,
  quote: string,
  startOffset: number | null,
  endOffset: number | null,
): { ok: true } | { ok: false; reason: string } {
  if (startOffset === null || endOffset === null) {
    return { ok: false, reason: 'startOffset or endOffset is null.' };
  }
  if (!Number.isInteger(startOffset) || !Number.isInteger(endOffset)) {
    return { ok: false, reason: 'Offsets must be integers.' };
  }
  if (startOffset < 0 || endOffset > rawText.length) {
    return {
      ok: false,
      reason: `Offsets [${startOffset}, ${endOffset}) are out of bounds for input length ${rawText.length}.`,
    };
  }
  if (endOffset <= startOffset) {
    return { ok: false, reason: 'endOffset must be strictly greater than startOffset.' };
  }
  if (quote.length === 0) {
    return { ok: false, reason: 'Quote must not be empty.' };
  }
  const actual = rawText.slice(startOffset, endOffset);
  if (actual !== quote) {
    return {
      ok: false,
      reason: `Substring mismatch: expected "${quote}" but rawText[${startOffset}:${endOffset}] is "${actual}".`,
    };
  }
  return { ok: true };
}

/**
 * Verifies every VagueFlag and every non-Missing ExtractedItem quote exists verbatim
 * at its exact reported character offsets in `rawText`.
 */
export function verifyGrounding(
  rawText: string,
  vagueFlags: readonly VagueFlag[],
  extractedItems: readonly ExtractedItem[],
): GroundingVerification {
  const failures: QuoteVerificationFailure[] = [];
  let checkedCount = 0;

  for (let i = 0; i < vagueFlags.length; i++) {
    const flag = vagueFlags[i]!;
    checkedCount += 1;
    const check = verifyQuoteSubstring(
      rawText,
      flag.quote,
      flag.startOffset,
      flag.endOffset,
    );
    if (!check.ok) {
      failures.push({
        kind: 'vague_flag',
        ref: `${flag.term}@${i}`,
        quote: flag.quote,
        startOffset: flag.startOffset,
        endOffset: flag.endOffset,
        reason: check.reason,
      });
    }
  }

  for (const item of extractedItems) {
    if (item.status === 'Missing') {
      continue;
    }
    checkedCount += 1;
    const check = verifyQuoteSubstring(
      rawText,
      item.quote,
      item.startOffset,
      item.endOffset,
    );
    if (!check.ok) {
      failures.push({
        kind: 'extracted_item',
        ref: item.id,
        quote: item.quote,
        startOffset: item.startOffset,
        endOffset: item.endOffset,
        reason: check.reason,
      });
    }
  }

  return {
    allValid: failures.length === 0,
    checkedCount,
    validCount: checkedCount - failures.length,
    failures,
  };
}
