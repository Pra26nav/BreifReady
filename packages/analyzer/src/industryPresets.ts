import { z } from 'zod';
import type { PrioritizedQuestion, QuestionPriority } from './reviewSchemas.js';

export const INDUSTRY_PRESET_IDS = [
  'web_dev',
  'mobile_app',
  'data_pipeline',
] as const;

export const IndustryPresetSchema = z.enum(INDUSTRY_PRESET_IDS);
export type IndustryPreset = z.infer<typeof IndustryPresetSchema>;

export interface IndustryDecisionSpec {
  key: string;
  label: string;
  priority: QuestionPriority;
  patterns: RegExp[];
  questionIfMissing: string;
  rationale: string;
}

export interface IndustryPresetConfig {
  id: IndustryPreset;
  name: string;
  shortLabel: string;
  description: string;
  multiplier: number;
  requiredDecisions: IndustryDecisionSpec[];
}

export const INDUSTRY_PRESETS: Record<IndustryPreset, IndustryPresetConfig> = {
  web_dev: {
    id: 'web_dev',
    name: 'Web Development',
    shortLabel: 'Web Dev',
    description:
      'Tailored for web applications and sites: breakpoints, hosting/CI, auth security, accessibility/SEO, and CMS ownership.',
    multiplier: 1.2,
    requiredDecisions: [
      {
        key: 'responsive_breakpoints',
        label: 'Responsive breakpoints & browser floor',
        priority: 'high',
        patterns: [
          /\b(responsive|mobile|tablet|desktop|breakpoints?|chrome|safari|firefox|browser support)\b/i,
        ],
        questionIfMissing:
          'Which viewports (desktop, tablet, mobile) and browser versions must be supported at launch?',
        rationale:
          'Undefined viewport/browser floors lead to late QA rework on layout bugs.',
      },
      {
        key: 'hosting_deployment',
        label: 'Hosting, DNS & CI/CD pipeline',
        priority: 'high',
        patterns: [
          /\b(hosting|deploy(ment)?|staging|production|vercel|netlify|aws|gcp|azure|ci\/cd|dns|domain)\b/i,
        ],
        questionIfMissing:
          'Where will the site be hosted, and who owns DNS cutover, staging, and CI/CD credentials?',
        rationale:
          'Missing hosting ownership commonly stalls launch week.',
      },
      {
        key: 'auth_security',
        label: 'Authentication & security requirements',
        priority: 'high',
        patterns: [
          /\b(auth(entication)?|login|sso|oauth|roles?|permissions?|rbac|cors|csrf|https|security|gdpr|hipaa|soc\s?2)\b/i,
        ],
        questionIfMissing:
          'What authentication flow, role permissions, and security/compliance baseline are required?',
        rationale:
          'Security and auth requirements multiply backend and QA scope if discovered late.',
      },
      {
        key: 'seo_accessibility',
        label: 'Accessibility (WCAG) & SEO baseline',
        priority: 'medium',
        patterns: [
          /\b(wcag|a11y|accessibility|aria|seo|meta tags?|sitemap|lighthouse|core web vitals)\b/i,
        ],
        questionIfMissing:
          'Which accessibility standard (e.g., WCAG 2.1 AA) and SEO requirements define sign-off?',
        rationale:
          'Retrofitting accessibility and SEO after build increases revision effort.',
      },
      {
        key: 'cms_content_owner',
        label: 'CMS & content handoff owner',
        priority: 'medium',
        patterns: [
          /\b(cms|contentful|sanity|wordpress|webflow|content owner|copy(writing)?|brand assets?|headlines?)\b/i,
        ],
        questionIfMissing:
          'Is a headless CMS required, and who owns delivering final copy and brand assets?',
        rationale:
          'Unowned content blocks final layout QA and launch approval.',
      },
    ],
  },

  mobile_app: {
    id: 'mobile_app',
    name: 'Mobile App',
    shortLabel: 'Mobile App',
    description:
      'Tailored for iOS/Android builds: OS floors, store submission, offline/push, device permissions, and analytics/crash SDKs.',
    multiplier: 1.45,
    requiredDecisions: [
      {
        key: 'platforms_os_floor',
        label: 'Target platforms & minimum OS versions',
        priority: 'high',
        patterns: [
          /\b(ios|android|react native|flutter|swift|kotlin|expo|cross[\s-]?platform|os version)\b/i,
        ],
        questionIfMissing:
          'Are we shipping iOS, Android, or both — native or cross-platform — and what is the minimum OS version?',
        rationale:
          'Platform choice drives build tooling, QA matrix, and store release effort.',
      },
      {
        key: 'app_store_submission',
        label: 'App Store & Play Store submission owner',
        priority: 'high',
        patterns: [
          /\b(app store|play store|testflight|store review|developer account|provisioning|signing)\b/i,
        ],
        questionIfMissing:
          'Who owns Apple/Google developer accounts, signing keys, store listing assets, and review compliance?',
        rationale:
          'Store review rejections and account setup delays can slip launches by weeks.',
      },
      {
        key: 'offline_push',
        label: 'Offline mode & push notifications',
        priority: 'high',
        patterns: [
          /\b(offline|sync|local storage|push notifications?|apns|fcm|background tasks?)\b/i,
        ],
        questionIfMissing:
          'Must the app support offline caching/conflict sync or push notifications (APNs/FCM) in v1?',
        rationale:
          'Offline sync and push delivery add substantial state and infrastructure complexity.',
      },
      {
        key: 'device_permissions',
        label: 'Device permissions & privacy disclosures',
        priority: 'medium',
        patterns: [
          /\b(camera|photos?|gps|location|biometrics?|face id|touch id|bluetooth|permissions?|privacy label)\b/i,
        ],
        questionIfMissing:
          'Which hardware permissions (camera, location, biometrics) and privacy disclosures are needed?',
        rationale:
          'Missing permission justifications trigger App Store rejection.',
      },
      {
        key: 'backend_api_analytics',
        label: 'Mobile API contract & crash analytics',
        priority: 'medium',
        patterns: [
          /\b(api|graphql|rest|sentry|crashlytics|firebase|analytics|telemetry|amplitude|mixpanel)\b/i,
        ],
        questionIfMissing:
          'Which backend API contract and crash/analytics SDKs must be integrated before release?',
        rationale:
          'Unversioned APIs break installed mobile clients that cannot be hot-reloaded.',
      },
    ],
  },

  data_pipeline: {
    id: 'data_pipeline',
    name: 'Data Pipeline',
    shortLabel: 'Data Pipeline',
    description:
      'Tailored for ETL/ELT and streaming workloads: source schemas, freshness SLAs, data quality/alerts, PII compliance, and warehouse consumers.',
    multiplier: 1.6,
    requiredDecisions: [
      {
        key: 'source_schemas',
        label: 'Source systems & schema contract',
        priority: 'high',
        patterns: [
          /\b(source|ingest(ion)?|etl|elt|cdc|kafka|s3|postgres|mysql|snowflake|bigquery|schema|batch|streaming)\b/i,
        ],
        questionIfMissing:
          'Which source systems, table schemas, and ingestion pattern (batch vs. streaming) are in scope?',
        rationale:
          'Undocumented source schemas cause silent pipeline breakage and rework.',
      },
      {
        key: 'sla_freshness',
        label: 'Freshness SLA, backfill & idempotency',
        priority: 'high',
        patterns: [
          /\b(sla|freshness|latency|hourly|daily|real[\s-]?time|backfill|idempoten(t|cy)|retry|schedule|cron)\b/i,
        ],
        questionIfMissing:
          'What data freshness SLA, historical backfill range, and retry/idempotency guarantees are required?',
        rationale:
          'Batch vs. real-time SLAs drastically change compute cost and architecture.',
      },
      {
        key: 'data_quality_alerts',
        label: 'Data quality checks & dead-letter alerting',
        priority: 'high',
        patterns: [
          /\b(data quality|great expectations|dbt tests?|schema drift|validation|dead[\s-]?letter|dlq|alert(ing)?|pagerduty|monitoring)\b/i,
        ],
        questionIfMissing:
          'Which data quality checks, schema-drift handling, dead-letter queues, and alert channels are needed?',
        rationale:
          'Without quality gates, corrupt data propagates silently to downstream dashboards.',
      },
      {
        key: 'privacy_compliance',
        label: 'PII masking, retention & compliance',
        priority: 'high',
        patterns: [
          /\b(pii|gdpr|hipaa|soc\s?2|mask(ing)?|encrypt(ion)?|retention|audit log|access control|rbac)\b/i,
        ],
        questionIfMissing:
          'Does the data contain PII/PHI requiring masking, encryption, retention limits, or audit logging?',
        rationale:
          'Unaddressed compliance rules block production promotion of data pipelines.',
      },
      {
        key: 'warehouse_consumption',
        label: 'Destination warehouse & BI consumers',
        priority: 'medium',
        patterns: [
          /\b(warehouse|lakehouse|iceberg|delta|dbt|looker|tableau|power bi|metabase|bi|lineage|downstream)\b/i,
        ],
        questionIfMissing:
          'What destination warehouse/tables, BI consumers, and lineage documentation complete delivery?',
        rationale:
          'Unaligned consumer expectations trigger post-launch schema refactors.',
      },
    ],
  },
};

export const INDUSTRY_PRESET_LIST: IndustryPresetConfig[] = [
  INDUSTRY_PRESETS.web_dev,
  INDUSTRY_PRESETS.mobile_app,
  INDUSTRY_PRESETS.data_pipeline,
];

export interface IndustryChecklistItem {
  key: string;
  label: string;
  priority: QuestionPriority;
  resolved: boolean;
  questionIfMissing: string;
  rationale: string;
}

export interface IndustryChecklistEvaluation {
  preset: IndustryPreset;
  items: IndustryChecklistItem[];
  resolvedCount: number;
  totalCount: number;
  missingCount: number;
}

export function evaluateIndustryChecklist(
  rawText: string,
  preset: IndustryPreset,
): IndustryChecklistEvaluation {
  const config = INDUSTRY_PRESETS[preset];
  const items: IndustryChecklistItem[] = config.requiredDecisions.map((spec) => {
    const resolved = spec.patterns.some((pattern) => pattern.test(rawText));
    return {
      key: spec.key,
      label: spec.label,
      priority: spec.priority,
      resolved,
      questionIfMissing: spec.questionIfMissing,
      rationale: spec.rationale,
    };
  });
  const resolvedCount = items.filter((item) => item.resolved).length;
  return {
    preset,
    items,
    resolvedCount,
    totalCount: items.length,
    missingCount: items.length - resolvedCount,
  };
}

const PRIORITY_WEIGHT: Record<QuestionPriority, number> = {
  high: 0,
  medium: 1,
  low: 2,
};

/**
 * Merges missing required decisions from the active IndustryPreset into the
 * prioritized question list and re-sorts by priority (`high` → `medium` → `low`).
 */
export function applyIndustryPresetToQuestions(
  baseQuestions: readonly PrioritizedQuestion[],
  rawText: string,
  preset: IndustryPreset,
): PrioritizedQuestion[] {
  const evalResult = evaluateIndustryChecklist(rawText, preset);
  const existing = new Set(baseQuestions.map((q) => q.question.trim().toLowerCase()));
  const merged: Array<Omit<PrioritizedQuestion, 'rank'>> = baseQuestions.map(
    ({ rank: _rank, ...rest }) => rest,
  );

  for (const item of evalResult.items) {
    if (item.resolved) continue;
    const normalized = item.questionIfMissing.trim().toLowerCase();
    if (existing.has(normalized)) continue;
    existing.add(normalized);
    merged.push({
      id: `q-ind-${preset}-${item.key}`,
      priority: item.priority,
      question: item.questionIfMissing,
      reason: `[${INDUSTRY_PRESETS[preset].shortLabel} preset · ${item.label}] ${item.rationale}`,
      source: 'preset_gap',
      missingDecisionKey: null,
      relatedItemId: null,
      relatedTerm: null,
    });
  }

  merged.sort((a, b) => PRIORITY_WEIGHT[a.priority] - PRIORITY_WEIGHT[b.priority]);
  return merged.map((entry, idx) => ({
    ...entry,
    rank: idx + 1,
  }));
}
