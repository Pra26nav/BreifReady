export {
  TO_BE_CONFIRMED,
  ItemCategorySchema,
  ItemStatusSchema,
  RolePresetSchema,
  ExtractedItemSchema,
  VagueFlagSchema,
  BriefScopeItemSchema,
  BriefDeliverableItemSchema,
  UnresolvedFieldSchema,
  BriefDraftSchema,
  QuoteVerificationFailureSchema,
  GroundingVerificationSchema,
  AnalyzeRequestSchema,
  AnalysisResultSchema,
  buildDefaultBriefDraft,
  type ItemCategory,
  type ItemStatus,
  type RolePreset,
  type ExtractedItem,
  type VagueFlag,
  type BriefScopeItem,
  type BriefDeliverableItem,
  type UnresolvedField,
  type BriefDraft,
  type QuoteVerificationFailure,
  type GroundingVerification,
  type AnalyzeRequest,
  type AnalysisResult,
} from './schemas.js';

export {
  MISSING_DECISION_KEYS,
  MissingDecisionKeySchema,
  QuestionPrioritySchema,
  QuestionSourceSchema,
  PrioritizedQuestionSchema,
  RejectedClaimSchema,
  GuardActionSchema,
  HallucinationGuardEventSchema,
  GuardReportSchema,
  ModelUsageModeSchema,
  ModelUsageSchema,
  ExtractRequestSchema,
  ReviewPayloadSchema,
  type MissingDecisionKey,
  type QuestionPriority,
  type QuestionSource,
  type PrioritizedQuestion,
  type RejectedClaim,
  type GuardAction,
  type HallucinationGuardEvent,
  type GuardReport,
  type ModelUsageMode,
  type ModelUsage,
  type ExtractRequest,
  type ReviewPayload,
} from './reviewSchemas.js';

export {
  PROMPT_INJECTION_NEUTRALIZED_FLAG,
  NeutralizedInjectionSchema,
  SanitizationReportSchema,
  sanitizePromptInput,
  type NeutralizedInjection,
  type SanitizationReport,
} from './sanitizer.js';

export {
  ROLE_PRESETS,
  ROLE_PRESET_LIST,
  type PresetDecisionKey,
  type PresetDecisionPriority,
  type ExpectedDeliverable,
  type RolePresetConfig,
} from './presets.js';

export {
  VAGUE_LEXICON,
  runVagueLexiconPass,
  getLexiconEntry,
  type LexiconEntry,
} from './lexicon.js';

export {
  verifyQuoteSubstring,
  normalizeForSubstringCheck,
  verifyQuoteAgainstRawRequest,
  verifyGrounding,
  type QuoteVerificationCheck,
} from './verify.js';

export {
  ENGINE_VERSION,
  analyzeBrief,
  formatBriefDraftAsMarkdown,
} from './analyze.js';

export {
  applyAntiHallucinationGuard,
  evaluateMissingDecisions,
  buildPrioritizedQuestions,
  createDeterministicExtractor,
  extractBriefReview,
  formatReviewAsMarkdown,
  type CandidateExtractedItem,
  type ProviderExtractionOutput,
  type ExtractorProvider,
  type GuardOptions,
  type ExtractionServiceOptions,
} from './extractionService.js';

export {
  scoreExtractedItem,
  computeBriefScores,
  type GroundingLevel,
  type ItemScore,
  type BriefScoreSummary,
} from './scoring.js';

export {
  calculateCostOfAmbiguity,
  computeBriefReadiness,
  type AmbiguityRiskCategory,
  type ReadinessBand,
  type AmbiguityLineItem,
  type CategoryHourRange,
  type CostOfAmbiguityReport,
  type BriefReadinessBreakdown,
  type BriefReadinessReport,
} from './readiness.js';

export {
  diffBriefRevisions,
  type BriefRevisionSnapshot,
  type StatusFlipDiff,
  type SilentScopeDriftDiff,
  type BriefDiffReport,
} from './diff.js';

export {
  INDUSTRY_PRESET_IDS,
  INDUSTRY_PRESETS,
  INDUSTRY_PRESET_LIST,
  IndustryPresetSchema,
  evaluateIndustryChecklist,
  applyIndustryPresetToQuestions,
  type IndustryPreset,
  type IndustryDecisionSpec,
  type IndustryPresetConfig,
  type IndustryChecklistItem,
  type IndustryChecklistEvaluation,
} from './industryPresets.js';

export {
  DisagreementKindSchema,
  DisagreementSeveritySchema,
  AdversarialFindingSchema,
  AdversarialCheckReportSchema,
  runDeterministicAdversarialCritic,
  runAdversarialSelfCheck,
  type DisagreementKind,
  type DisagreementSeverity,
  type AdversarialFinding,
  type AdversarialCheckReport,
  type AdversarialCriticProvider,
} from './adversarialCheck.js';

export {
  AuditSourceSchema,
  AuditEntrySchema,
  ReingestRequestSchema,
  mergeClientReply,
  type AuditSource,
  type AuditEntry,
  type ReingestRequest,
  type ReingestResult,
} from './reingest.js';
