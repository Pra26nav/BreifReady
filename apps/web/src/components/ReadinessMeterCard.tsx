import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Calculator,
  Gauge,
  X,
} from 'lucide-react';
import {
  INDUSTRY_PRESET_LIST,
  computeBriefReadiness,
  type AmbiguityRiskCategory,
  type IndustryPreset,
  type ReviewPayload,
} from '@briefready/analyzer';

interface ReadinessMeterCardProps {
  payload: ReviewPayload;
  previousScore: number | null;
  rawText?: string;
  industryPreset?: IndustryPreset | null;
  onChangeIndustryPreset?: (next: IndustryPreset | null) => void;
}

const RISK_CATEGORY_META: Record<
  AmbiguityRiskCategory,
  { label: string; className: string }
> = {
  scope_creep: {
    label: 'scope_creep',
    className: 'border-unclear-border/70 bg-unclear-bg text-unclear',
  },
  unpaid_revision: {
    label: 'unpaid_revision',
    className: 'border-missing-border/70 bg-missing-bg text-missing',
  },
  timeline_slip: {
    label: 'timeline_slip',
    className: 'border-border-strong bg-well text-ink',
  },
};

export function ReadinessMeterCard({
  payload,
  previousScore,
  rawText,
  industryPreset = null,
  onChangeIndustryPreset,
}: ReadinessMeterCardProps) {
  const [showMath, setShowMath] = useState(false);

  const report = useMemo(
    () =>
      computeBriefReadiness(payload, {
        previousScore,
        industryPreset,
        rawText,
      }),
    [payload, previousScore, industryPreset, rawText],
  );

  const { score, delta, band, breakdown, costOfAmbiguity, industryChecklist } = report;

  const barClass =
    band === 'ready'
      ? 'bg-confirmed'
      : band === 'needs_clarification'
        ? 'bg-unclear'
        : 'bg-missing';

  const bandLabel =
    band === 'ready'
      ? 'Ready'
      : band === 'needs_clarification'
        ? 'Needs clarification'
        : 'Blocked';

  return (
    <div
      data-testid="readiness-meter-card"
      className="relative border-b border-border-stone bg-[#faf9f5] px-5 py-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* Brief Readiness Meter (0–100) */}
        <div className="min-w-[220px] flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-ink-subtle">
              <Gauge className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
              Brief Readiness
            </span>
            <span
              data-testid="readiness-score-value"
              className="font-mono text-sm font-bold text-ink"
            >
              {score}/100
            </span>
            <span
              className={`rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${
                band === 'ready'
                  ? 'bg-confirmed-bg text-confirmed'
                  : band === 'needs_clarification'
                    ? 'bg-unclear-bg text-unclear'
                    : 'bg-missing-bg text-missing'
              }`}
            >
              {bandLabel}
            </span>
            {delta !== null && (
              <span
                data-testid="readiness-delta-badge"
                className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 font-mono text-[10.5px] font-semibold ${
                  delta > 0
                    ? 'bg-confirmed-bg text-confirmed'
                    : delta < 0
                      ? 'bg-missing-bg text-missing'
                      : 'bg-well text-ink-muted'
                }`}
              >
                {delta > 0 ? (
                  <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                ) : delta < 0 ? (
                  <ArrowDownRight className="h-3 w-3" aria-hidden="true" />
                ) : null}
                {previousScore} → {score} ({delta >= 0 ? `+${delta}` : delta})
              </span>
            )}
          </div>
          <div
            className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-border-stone"
            role="progressbar"
            aria-label="Brief Readiness Meter"
            aria-valuenow={score}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div
              className={`h-full transition-all duration-300 ${barClass}`}
              style={{ width: `${score}%` }}
            />
          </div>
        </div>

        {/* Cost of Ambiguity Summary + Show Math Popover Trigger */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="rounded-lg border border-border-stone bg-surface px-2.5 py-1.5 text-right">
            <div className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-ink-subtle">
              <AlertTriangle className="h-3 w-3 text-unclear" aria-hidden="true" />
              Cost of Ambiguity
            </div>
            <div
              data-testid="ambiguity-hours-range"
              className="font-mono text-xs font-bold text-ink"
            >
              {costOfAmbiguity.totalMinHours}–{costOfAmbiguity.totalMaxHours} hrs
            </div>
          </div>

          <button
            type="button"
            data-testid="show-math-button"
            aria-expanded={showMath}
            onClick={() => setShowMath((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border-strong bg-surface px-2.5 py-2 text-xs font-semibold text-ink hover:border-brand hover:bg-brand-soft hover:text-brand"
          >
            <Calculator className="h-3.5 w-3.5" aria-hidden="true" />
            Show math
          </button>
        </div>
      </div>

      {/* Category Chips + Industry Preset Selector */}
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {(['scope_creep', 'unpaid_revision', 'timeline_slip'] as const).map(
            (cat) => {
              const meta = RISK_CATEGORY_META[cat];
              const bucket = costOfAmbiguity.byCategory[cat];
              return (
                <span
                  key={cat}
                  className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 font-mono text-[10.5px] font-medium ${meta.className}`}
                >
                  {meta.label}: {bucket.count} ({bucket.minHours}–{bucket.maxHours}h)
                </span>
              );
            },
          )}
        </div>

        {onChangeIndustryPreset && (
          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            <label
              htmlFor="industry-preset-select"
              className="font-semibold text-ink-subtle"
            >
              Industry:
            </label>
            <select
              id="industry-preset-select"
              data-testid="industry-preset-select"
              value={industryPreset ?? ''}
              onChange={(e) =>
                onChangeIndustryPreset(
                  e.target.value ? (e.target.value as IndustryPreset) : null,
                )
              }
              className="rounded border border-border-strong bg-surface px-2 py-0.5 font-mono text-[11px] text-ink focus:border-brand focus:outline-none"
            >
              <option value="">Default (none)</option>
              {INDUSTRY_PRESET_LIST.map((preset) => (
                <option key={preset.id} value={preset.id}>
                  {preset.shortLabel} ({preset.id})
                </option>
              ))}
            </select>
            {industryChecklist && (
              <span
                data-testid="industry-checklist-count"
                className="rounded bg-well px-1.5 py-0.5 font-mono text-[10.5px] font-semibold text-ink"
              >
                {industryChecklist.resolvedCount}/{industryChecklist.totalCount} req
              </span>
            )}
          </div>
        )}
      </div>

      {/* Inspectable "Show math" Popover */}
      {showMath && (
        <div
          role="dialog"
          aria-label="Readiness and Cost of Ambiguity math breakdown"
          data-testid="show-math-popover"
          className="mt-3 rounded-xl border border-border-strong bg-surface p-4 shadow-lg"
        >
          <div className="flex items-start justify-between gap-2 border-b border-border-stone pb-2">
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-ink">
                Inspectable Math Breakdown
              </h3>
              <p className="mt-0.5 font-mono text-[11px] text-ink-muted">
                {breakdown.formula}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowMath(false)}
              aria-label="Close math breakdown"
              className="rounded p-1 text-ink-subtle hover:bg-well hover:text-ink"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="mt-3 grid gap-2 text-xs sm:grid-cols-3">
            <div className="rounded-lg border border-border-stone bg-well/60 p-2.5">
              <div className="text-[11px] font-semibold text-ink-subtle">
                Verified coverage
              </div>
              <div className="mt-0.5 font-mono text-sm font-bold text-ink">
                {breakdown.verifiedCoverageScore}/{breakdown.verifiedCoverageMax}
              </div>
              <div className="mt-0.5 text-[10.5px] text-ink-muted">
                {breakdown.verifiedRatio}% exact · {breakdown.groundedShare}% confirmed
              </div>
            </div>
            <div className="rounded-lg border border-border-stone bg-well/60 p-2.5">
              <div className="text-[11px] font-semibold text-ink-subtle">
                Canonical decisions
              </div>
              <div className="mt-0.5 font-mono text-sm font-bold text-ink">
                {breakdown.canonicalDecisionsScore}/{breakdown.canonicalDecisionsMax}
              </div>
              <div className="mt-0.5 text-[10.5px] text-ink-muted">
                {breakdown.resolvedDecisionsCount}/{breakdown.totalDecisionsCount} resolved
              </div>
            </div>
            <div className="rounded-lg border border-border-stone bg-well/60 p-2.5">
              <div className="text-[11px] font-semibold text-ink-subtle">
                Hygiene deduction
              </div>
              <div className="mt-0.5 font-mono text-sm font-bold text-ink">
                {breakdown.hygieneScore}/{breakdown.hygieneMax}
              </div>
              <div className="mt-0.5 text-[10.5px] text-ink-muted">
                −{breakdown.unclearPenalty} unclear · −{breakdown.missingPenalty} missing · −{breakdown.quarantinedPenalty} quarantined
              </div>
            </div>
          </div>

          <div className="mt-3">
            <h4 className="text-[11px] font-semibold uppercase tracking-wider text-ink-subtle">
              Cost of Ambiguity Formula ({costOfAmbiguity.items.length} items · multiplier {costOfAmbiguity.multiplier}× for {costOfAmbiguity.preset})
            </h4>
            {costOfAmbiguity.items.length === 0 ? (
              <p className="mt-1.5 text-xs text-confirmed">
                0 unresolved items — 0–0 hrs estimated ambiguity exposure.
              </p>
            ) : (
              <div className="mt-1.5 max-h-48 overflow-auto rounded-lg border border-border-stone">
                <table className="w-full text-left text-[11px]">
                  <thead className="bg-well text-ink-subtle">
                    <tr>
                      <th className="px-2.5 py-1.5 font-semibold">Item</th>
                      <th className="px-2.5 py-1.5 font-semibold">Risk</th>
                      <th className="px-2.5 py-1.5 font-semibold">Formula</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-stone">
                    {costOfAmbiguity.items.map((item) => (
                      <tr key={item.id}>
                        <td className="px-2.5 py-1.5 text-ink">{item.label}</td>
                        <td className="px-2.5 py-1.5 font-mono text-ink-muted">
                          {item.riskCategory}
                        </td>
                        <td className="px-2.5 py-1.5 font-mono text-ink">
                          {item.formula}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <p className="mt-2 text-[11px] italic text-ink-subtle">
              {costOfAmbiguity.disclaimer}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
