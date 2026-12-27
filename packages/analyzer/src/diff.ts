import { computeBriefReadiness } from './readiness.js';
import type { MissingDecisionKey, ReviewPayload } from './reviewSchemas.js';
import type { ExtractedItem, ItemStatus } from './schemas.js';

export interface BriefRevisionSnapshot {
  version: string;
  label: string;
  timestamp: string;
  sourceText: string;
  readinessScore: number;
  payload: ReviewPayload;
}

export interface StatusFlipDiff {
  key: string;
  id: string;
  label: string;
  category: ExtractedItem['category'];
  fromStatus: ItemStatus;
  toStatus: ItemStatus;
  beforeQuote: string;
  afterQuote: string;
  afterStartOffset: number | null;
  afterEndOffset: number | null;
}

export interface SilentScopeDriftDiff {
  key: string;
  id: string;
  label: string;
  category: ExtractedItem['category'];
  kind: 'unrequested_addition' | 'quote_mutation' | 'regression_to_unclear';
  beforeQuote: string | null;
  afterQuote: string;
  reason: string;
}

export interface BriefDiffReport {
  fromVersion: string;
  toVersion: string;
  readinessBefore: number;
  readinessAfter: number;
  readinessDelta: number;
  addedItems: ExtractedItem[];
  removedItems: ExtractedItem[];
  statusFlips: StatusFlipDiff[];
  silentScopeDrift: SilentScopeDriftDiff[];
  resolvedDecisions: MissingDecisionKey[];
  reopenedDecisions: MissingDecisionKey[];
}

function collectAllItems(payload: ReviewPayload): Map<string, ExtractedItem> {
  const map = new Map<string, ExtractedItem>();
  const all = [
    ...payload.confirmedItems,
    ...payload.unclearItems,
    ...payload.missingItems,
  ];
  for (const item of all) {
    const key = item.id || `${item.category}|${item.label}`;
    map.set(key, item);
  }
  return map;
}

function normalizeQuote(quote: string): string {
  return quote.replace(/\s+/g, ' ').trim();
}

/**
 * Compares any two brief revision snapshots (e.g. v1 vs v2) to surface:
 * - Added / removed claims
 * - Status flips (e.g. Missing -> Confirmed, Unclear -> Confirmed)
 * - Silent scope drift (new scope/feature/deliverable additions or altered quotes)
 * - Readiness score delta and resolved/reopened canonical decisions
 */
export function diffBriefRevisions(
  before: BriefRevisionSnapshot,
  after: BriefRevisionSnapshot,
): BriefDiffReport {
  const beforeMap = collectAllItems(before.payload);
  const afterMap = collectAllItems(after.payload);

  const addedItems: ExtractedItem[] = [];
  const removedItems: ExtractedItem[] = [];
  const statusFlips: StatusFlipDiff[] = [];
  const silentScopeDrift: SilentScopeDriftDiff[] = [];

  for (const [key, afterItem] of afterMap.entries()) {
    const beforeItem = beforeMap.get(key);
    if (!beforeItem) {
      addedItems.push(afterItem);
      if (
        afterItem.status !== 'Missing' &&
        (afterItem.category === 'feature' ||
          afterItem.category === 'deliverable' ||
          afterItem.category === 'constraint')
      ) {
        silentScopeDrift.push({
          key,
          id: afterItem.id,
          label: afterItem.label,
          category: afterItem.category,
          kind: 'unrequested_addition',
          beforeQuote: null,
          afterQuote: afterItem.quote,
          reason: `New ${afterItem.category} appeared in ${after.version} that was not present in ${before.version}.`,
        });
      }
      continue;
    }

    if (beforeItem.status !== afterItem.status) {
      statusFlips.push({
        key,
        id: afterItem.id,
        label: afterItem.label,
        category: afterItem.category,
        fromStatus: beforeItem.status,
        toStatus: afterItem.status,
        beforeQuote: beforeItem.quote,
        afterQuote: afterItem.quote,
        afterStartOffset: afterItem.startOffset,
        afterEndOffset: afterItem.endOffset,
      });

      if (beforeItem.status === 'Confirmed' && afterItem.status !== 'Confirmed') {
        silentScopeDrift.push({
          key,
          id: afterItem.id,
          label: afterItem.label,
          category: afterItem.category,
          kind: 'regression_to_unclear',
          beforeQuote: beforeItem.quote,
          afterQuote: afterItem.quote,
          reason: `Previously Confirmed item regressed to ${afterItem.status} in ${after.version}.`,
        });
      }
    } else if (
      beforeItem.status === 'Confirmed' &&
      normalizeQuote(beforeItem.quote) !== normalizeQuote(afterItem.quote)
    ) {
      silentScopeDrift.push({
        key,
        id: afterItem.id,
        label: afterItem.label,
        category: afterItem.category,
        kind: 'quote_mutation',
        beforeQuote: beforeItem.quote,
        afterQuote: afterItem.quote,
        reason: `Quote text changed on a Confirmed item between ${before.version} and ${after.version} without an explicit status transition.`,
      });
    }
  }

  for (const [key, beforeItem] of beforeMap.entries()) {
    if (!afterMap.has(key)) {
      removedItems.push(beforeItem);
    }
  }

  const beforeMissing = new Set(before.payload.missingDecisions);
  const afterMissing = new Set(after.payload.missingDecisions);
  const resolvedDecisions = before.payload.missingDecisions.filter(
    (d) => !afterMissing.has(d),
  );
  const reopenedDecisions = after.payload.missingDecisions.filter(
    (d) => !beforeMissing.has(d),
  );

  const readinessBefore =
    typeof before.readinessScore === 'number'
      ? before.readinessScore
      : computeBriefReadiness(before.payload).score;
  const readinessAfter =
    typeof after.readinessScore === 'number'
      ? after.readinessScore
      : computeBriefReadiness(after.payload).score;

  return {
    fromVersion: before.version,
    toVersion: after.version,
    readinessBefore,
    readinessAfter,
    readinessDelta: readinessAfter - readinessBefore,
    addedItems,
    removedItems,
    statusFlips,
    silentScopeDrift,
    resolvedDecisions,
    reopenedDecisions,
  };
}
