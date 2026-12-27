import { z } from 'zod';
import { SanitizationReportSchema } from './sanitizer.js';

/**
 * Literal placeholder used whenever a BriefDraft field is not grounded in the raw input.
 */
export const TO_BE_CONFIRMED = 'To be confirmed' as const;

export const ItemCategorySchema = z.enum([
  'deliverable',
  'feature',
  'constraint',
  'date',
  'responsibility',
]);
export type ItemCategory = z.infer<typeof ItemCategorySchema>;

export const ItemStatusSchema = z.enum(['Confirmed', 'Unclear', 'Missing']);
export type ItemStatus = z.infer<typeof ItemStatusSchema>;

export const RolePresetSchema = z.enum([
  'web_app',
  'landing_page',
  'design_sprint',
]);
export type RolePreset = z.infer<typeof RolePresetSchema>;

/**
 * Grounded (or explicitly Missing) item extracted from raw client input.
 * - For `Confirmed` and `Unclear` items, `quote` must be non-empty and
 *   `rawText.slice(startOffset, endOffset) === quote`.
 * - For `Missing` items, `quote` is `""` and offsets are `null`.
 */
export const ExtractedItemSchema = z
  .object({
    id: z.string().min(1),
    category: ItemCategorySchema,
    status: ItemStatusSchema,
    label: z.string().min(1),
    quote: z.string(),
    startOffset: z.number().int().nonnegative().nullable(),
    endOffset: z.number().int().nonnegative().nullable(),
    rationale: z.string().min(1),
  })
  .superRefine((item, ctx) => {
    if (item.status === 'Missing') {
      if (item.quote !== '') {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['quote'],
          message: 'Missing items must have an empty quote string.',
        });
      }
      if (item.startOffset !== null || item.endOffset !== null) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['startOffset'],
          message: 'Missing items must have null startOffset and endOffset.',
        });
      }
      return;
    }

    if (item.quote.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['quote'],
        message: 'Non-missing items must include a non-empty verbatim quote.',
      });
    }
    if (item.startOffset === null || item.endOffset === null) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['startOffset'],
        message: 'Non-missing items must include integer startOffset and endOffset.',
      });
      return;
    }
    if (item.endOffset <= item.startOffset) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['endOffset'],
        message: 'endOffset must be greater than startOffset.',
      });
    }
    if (item.endOffset - item.startOffset !== item.quote.length) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['quote'],
        message: 'Quote length must equal endOffset - startOffset.',
      });
    }
  });
export type ExtractedItem = z.infer<typeof ExtractedItemSchema>;

/**
 * Flagged vague/ambiguous term detected by the deterministic lexicon pass.
 */
export const VagueFlagSchema = z
  .object({
    term: z.string().min(1),
    quote: z.string().min(1),
    startOffset: z.number().int().nonnegative(),
    endOffset: z.number().int().positive(),
    whyRisky: z.string().min(1),
  })
  .superRefine((flag, ctx) => {
    if (flag.endOffset <= flag.startOffset) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['endOffset'],
        message: 'endOffset must be greater than startOffset.',
      });
    }
    if (flag.endOffset - flag.startOffset !== flag.quote.length) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['quote'],
        message: 'Quote length must equal endOffset - startOffset.',
      });
    }
  });
export type VagueFlag = z.infer<typeof VagueFlagSchema>;

export const BriefScopeItemSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  value: z.string().min(1),
  status: ItemStatusSchema,
  sourceItemIds: z.array(z.string()),
});
export type BriefScopeItem = z.infer<typeof BriefScopeItemSchema>;

export const BriefDeliverableItemSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  value: z.string().min(1),
  status: ItemStatusSchema,
  required: z.boolean(),
  sourceItemIds: z.array(z.string()),
});
export type BriefDeliverableItem = z.infer<typeof BriefDeliverableItemSchema>;

export const UnresolvedFieldSchema = z.object({
  field: z.string().min(1),
  value: z.literal(TO_BE_CONFIRMED),
  reason: z.string().min(1),
});
export type UnresolvedField = z.infer<typeof UnresolvedFieldSchema>;

/**
 * Structured brief draft where every ungrounded field defaults to "To be confirmed".
 */
export const BriefDraftSchema = z.object({
  projectTitle: z.string().min(1).default(TO_BE_CONFIRMED),
  summary: z.string().min(1).default(TO_BE_CONFIRMED),
  scopeItems: z.array(BriefScopeItemSchema),
  deliverablesChecklist: z.array(BriefDeliverableItemSchema),
  clientQuestions: z.array(z.string().min(1)),
  unresolvedFields: z.array(UnresolvedFieldSchema),
});
export type BriefDraft = z.infer<typeof BriefDraftSchema>;

export const QuoteVerificationFailureSchema = z.object({
  kind: z.enum(['vague_flag', 'extracted_item']),
  ref: z.string().min(1),
  quote: z.string(),
  startOffset: z.number().int().nullable(),
  endOffset: z.number().int().nullable(),
  reason: z.string().min(1),
});
export type QuoteVerificationFailure = z.infer<
  typeof QuoteVerificationFailureSchema
>;

export const GroundingVerificationSchema = z.object({
  allValid: z.boolean(),
  checkedCount: z.number().int().nonnegative(),
  validCount: z.number().int().nonnegative(),
  failures: z.array(QuoteVerificationFailureSchema),
});
export type GroundingVerification = z.infer<typeof GroundingVerificationSchema>;

export const AnalyzeRequestSchema = z.object({
  rawText: z.string().min(1, 'Input text cannot be empty.').max(100_000),
  preset: RolePresetSchema.default('web_app'),
});
export type AnalyzeRequest = z.infer<typeof AnalyzeRequestSchema>;

export const AnalysisResultSchema = z.object({
  preset: RolePresetSchema,
  analyzedAt: z.string().datetime(),
  engineVersion: z.string().min(1),
  rawTextLength: z.number().int().nonnegative(),
  vagueFlags: z.array(VagueFlagSchema),
  extractedItems: z.array(ExtractedItemSchema),
  briefDraft: BriefDraftSchema,
  verification: GroundingVerificationSchema,
  sanitization: SanitizationReportSchema.optional(),
});
export type AnalysisResult = z.infer<typeof AnalysisResultSchema>;

/**
 * Helper to verify that a candidate analysis object's quotes match the exact
 * character ranges inside `rawText`.
 */
export function buildDefaultBriefDraft(): BriefDraft {
  return BriefDraftSchema.parse({
    projectTitle: TO_BE_CONFIRMED,
    summary: TO_BE_CONFIRMED,
    scopeItems: [
      {
        id: 'scope-default',
        label: 'Scope',
        value: TO_BE_CONFIRMED,
        status: 'Missing',
        sourceItemIds: [],
      },
    ],
    deliverablesChecklist: [
      {
        id: 'deliv-default',
        label: 'Deliverables',
        value: TO_BE_CONFIRMED,
        status: 'Missing',
        required: true,
        sourceItemIds: [],
      },
    ],
    clientQuestions: [],
    unresolvedFields: [
      {
        field: 'projectTitle',
        value: TO_BE_CONFIRMED,
        reason: 'No explicit project title was found in the raw input.',
      },
      {
        field: 'summary',
        value: TO_BE_CONFIRMED,
        reason: 'No grounded project summary was found in the raw input.',
      },
    ],
  });
}
