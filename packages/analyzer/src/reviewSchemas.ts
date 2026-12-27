import { z } from 'zod';
import { SanitizationReportSchema } from './sanitizer.js';
import {
  BriefDraftSchema,
  ExtractedItemSchema,
  GroundingVerificationSchema,
  ItemCategorySchema,
  ItemStatusSchema,
  RolePresetSchema,
  VagueFlagSchema,
} from './schemas.js';

/**
 * Canonical decisions that every project brief must resolve before kickoff.
 */
export const MISSING_DECISION_KEYS = [
  'pages',
  'features',
  'content_owner',
  'deadline',
  'definition_of_done',
] as const;

export const MissingDecisionKeySchema = z.enum(MISSING_DECISION_KEYS);
export type MissingDecisionKey = z.infer<typeof MissingDecisionKeySchema>;

export const QuestionPrioritySchema = z.enum(['high', 'medium', 'low']);
export type QuestionPriority = z.infer<typeof QuestionPrioritySchema>;

export const QuestionSourceSchema = z.enum([
  'missing_decision',
  'vague_flag',
  'unclear_item',
  'preset_gap',
  'unresolved_field',
]);
export type QuestionSource = z.infer<typeof QuestionSourceSchema>;

export const PrioritizedQuestionSchema = z.object({
  id: z.string().min(1),
  rank: z.number().int().positive(),
  priority: QuestionPrioritySchema,
  question: z.string().min(1),
  reason: z.string().min(1),
  source: QuestionSourceSchema,
  missingDecisionKey: MissingDecisionKeySchema.nullable(),
  relatedItemId: z.string().nullable(),
  relatedTerm: z.string().nullable(),
});
export type PrioritizedQuestion = z.infer<typeof PrioritizedQuestionSchema>;

export const GuardActionSchema = z.enum(['dropped', 'downgraded_to_unclear']);
export type GuardAction = z.infer<typeof GuardActionSchema>;

export const HallucinationGuardEventSchema = z.object({
  itemId: z.string().min(1),
  label: z.string().min(1),
  category: ItemCategorySchema,
  originalStatus: ItemStatusSchema,
  originalQuote: z.string(),
  originalStartOffset: z.number().int().nullable(),
  originalEndOffset: z.number().int().nullable(),
  action: GuardActionSchema,
  repairedStartOffset: z.number().int().nonnegative().nullable(),
  repairedEndOffset: z.number().int().positive().nullable(),
  reason: z.string().min(1),
});
export type HallucinationGuardEvent = z.infer<
  typeof HallucinationGuardEventSchema
>;

export const RejectedClaimSchema = z.object({
  itemId: z.string().min(1),
  label: z.string().min(1),
  category: ItemCategorySchema,
  originalStatus: ItemStatusSchema,
  quote: z.string(),
  startOffset: z.number().int().nullable(),
  endOffset: z.number().int().nullable(),
  reason: z.string().min(1),
});
export type RejectedClaim = z.infer<typeof RejectedClaimSchema>;

export const GuardReportSchema = z.object({
  enforced: z.literal(true),
  inspectedCount: z.number().int().nonnegative(),
  passedCount: z.number().int().nonnegative(),
  downgradedCount: z.number().int().nonnegative(),
  droppedCount: z.number().int().nonnegative(),
  hallucinationsCaught: z.number().int().nonnegative().default(0),
  rejectedClaims: z.array(RejectedClaimSchema).default([]),
  events: z.array(HallucinationGuardEventSchema),
});
export type GuardReport = z.infer<typeof GuardReportSchema>;

export const ModelUsageModeSchema = z.enum([
  'deterministic_fallback',
  'llm',
  'llm_with_fallback',
]);
export type ModelUsageMode = z.infer<typeof ModelUsageModeSchema>;

export const ModelUsageSchema = z.object({
  mode: ModelUsageModeSchema,
  provider: z.string().min(1),
  model: z.string().min(1),
  usedFallback: z.boolean(),
  fallbackReason: z.string().nullable(),
  promptTokens: z.number().int().nonnegative().nullable(),
  completionTokens: z.number().int().nonnegative().nullable(),
  totalTokens: z.number().int().nonnegative().nullable(),
  estimatedCostUsd: z.number().nonnegative().nullable(),
  latencyMs: z.number().nonnegative(),
});
export type ModelUsage = z.infer<typeof ModelUsageSchema>;

export const ExtractRequestSchema = z.object({
  rawRequest: z.string().min(1, 'rawRequest cannot be empty.').max(100_000),
  preset: RolePresetSchema.optional(),
});
export type ExtractRequest = z.infer<typeof ExtractRequestSchema>;

/**
 * Validated review payload separating Confirmed, Unclear, and Missing items,
 * enforcing the anti-hallucination guard, listing missing canonical decisions,
 * prioritizing client questions, and recording AI/model usage metadata.
 */
export const ReviewPayloadSchema = z
  .object({
    preset: RolePresetSchema,
    presetExplicit: z.boolean(),
    analyzedAt: z.string().datetime(),
    engineVersion: z.string().min(1),
    rawRequestLength: z.number().int().nonnegative(),
    confirmedItems: z.array(ExtractedItemSchema),
    unclearItems: z.array(ExtractedItemSchema),
    missingItems: z.array(ExtractedItemSchema),
    missingDecisions: z.array(MissingDecisionKeySchema),
    vagueFlags: z.array(VagueFlagSchema),
    prioritizedQuestions: z.array(PrioritizedQuestionSchema),
    briefDraft: BriefDraftSchema,
    guardReport: GuardReportSchema,
    rejectedClaims: z.array(RejectedClaimSchema).default([]),
    hallucinationsCaught: z.number().int().nonnegative().default(0),
    sanitization: SanitizationReportSchema.optional(),
    verification: GroundingVerificationSchema,
    modelUsage: ModelUsageSchema,
  })
  .superRefine((payload, ctx) => {
    for (let i = 0; i < payload.confirmedItems.length; i++) {
      const item = payload.confirmedItems[i];
      if (item?.status !== 'Confirmed') {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['confirmedItems', i, 'status'],
          message: 'confirmedItems may only contain items with status "Confirmed".',
        });
      }
      if (!item || item.quote.length === 0 || item.startOffset === null || item.endOffset === null) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['confirmedItems', i, 'quote'],
          message: 'Only verified items with non-empty quotes and exact offsets can be Confirmed.',
        });
      }
    }
    for (let i = 0; i < payload.unclearItems.length; i++) {
      if (payload.unclearItems[i]?.status !== 'Unclear') {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['unclearItems', i, 'status'],
          message: 'unclearItems may only contain items with status "Unclear".',
        });
      }
    }
    for (let i = 0; i < payload.missingItems.length; i++) {
      if (payload.missingItems[i]?.status !== 'Missing') {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['missingItems', i, 'status'],
          message: 'missingItems may only contain items with status "Missing".',
        });
      }
    }
  });
export type ReviewPayload = z.infer<typeof ReviewPayloadSchema>;
