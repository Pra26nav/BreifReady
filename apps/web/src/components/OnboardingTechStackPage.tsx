import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import {
  collectUniqueTechStacks,
  filterProjectsByCriteria,
} from '../lib/onboardingStore';
import type { ProjectRecord } from '../lib/projectsStore';

interface OnboardingTechStackPageProps {
  projects: ProjectRecord[];
  initialSelected: string[];
  onBack: () => void;
  onContinue: (selectedStacks: string[]) => void;
}

export function OnboardingTechStackPage({
  projects,
  initialSelected,
  onBack,
  onContinue,
}: OnboardingTechStackPageProps) {
  const [selected, setSelected] = useState<string[]>(initialSelected);
  const [query, setQuery] = useState('');
  const [dropdownOpen, setDropdownOpen] = useState(true);

  const availableStacks = useMemo(
    () => collectUniqueTechStacks(projects),
    [projects],
  );

  const filteredStacks = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return availableStacks;
    return availableStacks.filter((stack) => stack.toLowerCase().includes(q));
  }, [availableStacks, query]);

  const matchingCount = useMemo(
    () =>
      filterProjectsByCriteria(projects, {
        selectedStacks: selected,
        group: 'all',
      }).length,
    [projects, selected],
  );

  const toggleStack = (stack: string) => {
    setSelected((prev) =>
      prev.includes(stack) ? prev.filter((s) => s !== stack) : [...prev, stack],
    );
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-10 sm:px-6">
      {/* Step Header */}
      <div className="mb-6 space-y-1 text-center">
        <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-brand">
          Step 2 of 3 · Tech-Stack Discovery
        </p>
        <h1 className="font-serif text-3xl font-bold tracking-tight text-ink">
          Which tech stack do you want to work with?
        </h1>
        <p className="text-sm text-ink-muted">
          Pick one or more technologies to filter matching briefs, or choose{' '}
          <strong>Show All Stacks</strong>.
        </p>
      </div>

      {/* Step Progress Bar */}
      <div className="mb-6 grid grid-cols-3 gap-2" aria-hidden="true">
        <div className="h-1.5 rounded-full bg-brand" />
        <div className="h-1.5 rounded-full bg-brand" />
        <div className="h-1.5 rounded-full bg-border-stone" />
      </div>

      {/* Centered Card */}
      <div className="space-y-5 rounded-2xl border border-border-stone bg-surface p-6 shadow-[0_2px_12px_rgba(27,27,24,0.04)] sm:p-7">
        {/* Selected Removable Pills */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-[10.5px] font-semibold uppercase tracking-wider text-ink-subtle">
              Selected Stacks ({selected.length === 0 ? 'All' : selected.length})
            </span>
            <button
              type="button"
              onClick={() => setSelected([])}
              className="text-xs font-semibold text-[#2F4858] hover:underline"
            >
              Show All Stacks
            </button>
          </div>

          <div className="flex min-h-[36px] flex-wrap items-center gap-1.5 rounded-lg border border-border-stone bg-well/60 p-2">
            {selected.length === 0 ? (
              <span className="px-1 text-xs text-ink-subtle">
                All stacks included — select chips below to narrow your feed.
              </span>
            ) : (
              selected.map((stack) => (
                <span
                  key={stack}
                  className="inline-flex items-center gap-1 rounded-full border border-brand/35 bg-brand-soft px-2.5 py-0.5 font-mono text-[11px] font-semibold text-brand"
                >
                  {stack}
                  <button
                    type="button"
                    aria-label={`Remove ${stack}`}
                    onClick={() => toggleStack(stack)}
                    className="rounded-full p-0.5 hover:bg-brand hover:text-white"
                  >
                    <X className="h-2.5 w-2.5" aria-hidden="true" />
                  </button>
                </span>
              ))
            )}
          </div>
        </div>

        {/* Searchable Dropdown */}
        <div className="space-y-2">
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-ink-subtle"
              aria-hidden="true"
            />
            <input
              type="text"
              value={query}
              onFocus={() => setDropdownOpen(true)}
              onChange={(e) => {
                setQuery(e.target.value);
                setDropdownOpen(true);
              }}
              placeholder="Search tech stacks (e.g., React, TypeScript, Figma, Postgres)..."
              aria-label="Search tech stacks"
              className="w-full rounded-lg border border-border-strong bg-surface py-2 pr-3 pl-9 text-sm text-ink placeholder:text-ink-subtle focus:border-brand focus:outline-none"
            />
          </div>

          {dropdownOpen && (
            <div
              role="listbox"
              aria-multiselectable="true"
              aria-label="Available tech stacks"
              className="max-h-56 overflow-y-auto rounded-xl border border-border-stone bg-[#FAF8F4] p-2"
            >
              <button
                type="button"
                onClick={() => setSelected([])}
                className={`mb-1 flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs font-semibold transition-colors ${
                  selected.length === 0
                    ? 'bg-brand text-white'
                    : 'text-[#2F4858] hover:bg-surface'
                }`}
              >
                <span>Show All Stacks</span>
                {selected.length === 0 && (
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </button>

              {filteredStacks.length === 0 ? (
                <p className="px-3 py-4 text-center text-xs text-ink-subtle">
                  No matching stack for &ldquo;{query}&rdquo;.
                </p>
              ) : (
                <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
                  {filteredStacks.map((stack) => {
                    const isChecked = selected.includes(stack);
                    return (
                      <button
                        key={stack}
                        role="option"
                        aria-selected={isChecked}
                        type="button"
                        onClick={() => toggleStack(stack)}
                        className={`flex items-center justify-between rounded-lg border px-3 py-2 text-left font-mono text-xs transition-colors ${
                          isChecked
                            ? 'border-brand bg-brand-soft font-semibold text-brand'
                            : 'border-transparent bg-surface text-ink hover:border-border-strong'
                        }`}
                      >
                        <span className="truncate">{stack}</span>
                        {isChecked && (
                          <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Live Match Counter */}
        <div className="flex items-center justify-between rounded-xl border border-confirmed-border/70 bg-confirmed-bg/55 px-4 py-3">
          <span className="inline-flex items-center gap-2 text-xs font-semibold text-confirmed">
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            <span data-testid="matching-projects-count">
              {matchingCount} matching project{matchingCount === 1 ? '' : 's'}{' '}
              found
            </span>
          </span>
          <span className="font-mono text-[10.5px] text-ink-muted">
            of {projects.length} total
          </span>
        </div>

        {/* Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border-strong bg-surface px-4 py-2 text-xs font-semibold text-ink hover:bg-well"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Back to Profile
          </button>

          <button
            type="button"
            onClick={() => onContinue(selected)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-brand-hover"
          >
            Find Matching Projects
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
