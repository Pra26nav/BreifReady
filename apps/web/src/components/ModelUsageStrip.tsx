import { Cpu, ShieldAlert, ShieldCheck } from 'lucide-react';
import type { GuardReport, ModelUsage, SanitizationReport } from '@briefready/analyzer';

interface ModelUsageStripProps {
  modelUsage: ModelUsage;
  guardReport: GuardReport;
  hallucinationsCaught?: number;
  sanitization?: SanitizationReport;
}

export function ModelUsageStrip({
  modelUsage,
  guardReport,
  hallucinationsCaught,
  sanitization,
}: ModelUsageStripProps) {
  const caught = hallucinationsCaught ?? guardReport.hallucinationsCaught ?? 0;
  const injectionNeutralized = sanitization?.prompt_injection_neutralized ?? false;
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border-stone bg-surface px-3.5 py-2 text-[11px] text-ink-muted">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="inline-flex items-center gap-1.5 font-medium text-ink">
          <Cpu className="h-3.5 w-3.5 text-ink-subtle" aria-hidden="true" />
          <span className="font-mono">{modelUsage.model}</span>
        </span>
        <span className="rounded bg-paper px-1.5 py-0.5 font-medium text-ink-muted">
          {modelUsage.mode === 'deterministic_fallback'
            ? 'Deterministic fallback'
            : modelUsage.mode === 'llm_with_fallback'
              ? 'LLM → fallback'
              : 'Live LLM'}
        </span>
        <span className="font-mono text-ink-subtle">
          {modelUsage.latencyMs.toFixed(1)} ms
        </span>
        <span className="font-mono text-ink-subtle">
          {modelUsage.totalTokens ?? 0} tok
        </span>
        <span className="font-mono text-ink-subtle">
          ${(modelUsage.estimatedCostUsd ?? 0).toFixed(4)}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        {injectionNeutralized && (
          <span
            className="inline-flex items-center gap-1 rounded bg-unclear-bg px-1.5 py-0.5 font-mono text-[10.5px] font-semibold text-unclear"
            title="Instruction-override phrases were neutralized into inert data"
          >
            <ShieldAlert className="h-3 w-3" aria-hidden="true" />
            prompt_injection_neutralized ({sanitization?.neutralizedCount ?? 0})
          </span>
        )}
        <div
          className={`inline-flex items-center gap-1.5 font-medium ${
            caught > 0 ? 'text-missing' : 'text-confirmed'
          }`}
          title={modelUsage.fallbackReason ?? 'Anti-hallucination guard active'}
        >
          {caught > 0 ? (
            <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          <span>
            Guard: {guardReport.passedCount}/{guardReport.inspectedCount} exact
            {guardReport.downgradedCount > 0 &&
              ` · ${guardReport.downgradedCount} downgraded`}
            {` · ${caught} hallucination${caught === 1 ? '' : 's'} caught`}
          </span>
        </div>
      </div>
    </div>
  );
}
