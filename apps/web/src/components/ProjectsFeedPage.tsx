import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Calendar,
  Check,
  ChevronDown,
  CircleDashed,
  DollarSign,
  RotateCcw,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import { TO_BE_CONFIRMED } from '@briefready/analyzer';
import {
  collectUniqueTechStacks,
  filterProjectsByCriteria,
  type ProjectFeedGroupFilter,
} from '../lib/onboardingStore';
import {
  getProjectGroupLabel,
  normalizeGroundedValue,
  type ProjectRecord,
} from '../lib/projectsStore';

interface ProjectsFeedPageProps {
  projects: ProjectRecord[];
  selectedStacks: string[];
  onChangeSelectedStacks: (stacks: string[]) => void;
  onOpenProject: (projectId: string) => void;
  onEditOnboarding: () => void;
}

const GROUP_OPTIONS: Array<{ id: ProjectFeedGroupFilter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'live', label: 'Live' },
  { id: 'enrolled', label: 'Enrolled' },
  { id: 'upcoming', label: 'Upcoming' },
];

export function ProjectsFeedPage({
  projects,
  selectedStacks,
  onChangeSelectedStacks,
  onOpenProject,
  onEditOnboarding,
}: ProjectsFeedPageProps) {
  const [groupFilter, setGroupFilter] = useState<ProjectFeedGroupFilter>('all');
  const [stackMenuOpen, setStackMenuOpen] = useState(false);
  const [stackQuery, setStackQuery] = useState('');
  const dropdownRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!stackMenuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target as Node)
      ) {
        setStackMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setStackMenuOpen(false);
    };
    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [stackMenuOpen]);

  const availableStacks = useMemo(
    () => collectUniqueTechStacks(projects),
    [projects],
  );

  const visibleStackOptions = useMemo(() => {
    const q = stackQuery.trim().toLowerCase();
    return q
      ? availableStacks.filter((s) => s.toLowerCase().includes(q))
      : availableStacks;
  }, [availableStacks, stackQuery]);

  const matchedProjects = useMemo(
    () =>
      filterProjectsByCriteria(projects, {
        selectedStacks,
        group: groupFilter,
      }),
    [projects, selectedStacks, groupFilter],
  );

  const selectedSet = useMemo(
    () => new Set(selectedStacks.map((s) => s.toLowerCase())),
    [selectedStacks],
  );

  const toggleStack = (stack: string) => {
    onChangeSelectedStacks(
      selectedStacks.includes(stack)
        ? selectedStacks.filter((s) => s !== stack)
        : [...selectedStacks, stack],
    );
  };

  const resetAllFilters = () => {
    onChangeSelectedStacks([]);
    setGroupFilter('all');
    setStackQuery('');
  };

  const hasActiveFilters = selectedStacks.length > 0 || groupFilter !== 'all';

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-7 sm:px-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-brand">
            Step 3 of 3 · Filtered Projects Feed
          </p>
          <h1 className="font-serif text-3xl font-bold tracking-tight text-ink">
            Projects matching your stack
          </h1>
          <p className="text-sm text-ink-muted">
            Showing <strong className="text-ink">{matchedProjects.length}</strong>{' '}
            of {projects.length} projects. Click any card for overview, service
            agreement, team chat, and grounded Q&amp;A.
          </p>
        </div>

        <button
          type="button"
          onClick={onEditOnboarding}
          className="rounded-lg border border-border-strong bg-surface px-3.5 py-2 text-xs font-semibold text-ink hover:bg-well"
        >
          Edit Profile &amp; Stack
        </button>
      </div>

      {/* Compact Filters Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border-stone bg-surface p-3.5 shadow-[0_1px_2px_rgba(27,27,24,0.03)]">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 px-1 font-mono text-[11px] font-semibold uppercase tracking-wider text-ink-subtle">
            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
            Filters:
          </span>

          {/* Tech-Stack Multi-Select Dropdown */}
          <div ref={dropdownRef} className="relative">
            <button
              type="button"
              aria-haspopup="listbox"
              aria-expanded={stackMenuOpen}
              onClick={() => setStackMenuOpen((o) => !o)}
              className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                selectedStacks.length > 0
                  ? 'border-brand bg-brand-soft text-brand'
                  : 'border-border-strong bg-surface text-ink hover:bg-well'
              }`}
            >
              <span>
                {selectedStacks.length === 0
                  ? 'Tech Stack: All'
                  : `Tech Stack: ${selectedStacks.slice(0, 2).join(', ')}${
                      selectedStacks.length > 2
                        ? ` +${selectedStacks.length - 2}`
                        : ''
                    }`}
              </span>
              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
            </button>

            {stackMenuOpen && (
              <div className="absolute left-0 z-30 mt-2 w-64 rounded-xl border border-border-stone bg-surface p-2 shadow-xl">
                <div className="relative mb-2">
                  <Search
                    className="pointer-events-none absolute top-2 left-2.5 h-3.5 w-3.5 text-ink-subtle"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    value={stackQuery}
                    onChange={(e) => setStackQuery(e.target.value)}
                    placeholder="Filter stacks…"
                    className="w-full rounded-md border border-border-strong bg-paper/50 py-1.5 pr-2 pl-8 text-xs text-ink focus:border-brand focus:bg-surface focus:outline-none"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => onChangeSelectedStacks([])}
                  className="mb-1 flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-left text-xs font-semibold text-[#2F4858] hover:bg-well"
                >
                  <span>Show All Stacks</span>
                  {selectedStacks.length === 0 && (
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                </button>
                <div className="max-h-52 space-y-0.5 overflow-y-auto">
                  {visibleStackOptions.map((stack) => {
                    const active = selectedStacks.includes(stack);
                    return (
                      <button
                        key={stack}
                        type="button"
                        onClick={() => toggleStack(stack)}
                        className={`flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-left font-mono text-xs ${
                          active
                            ? 'bg-brand-soft font-semibold text-brand'
                            : 'text-ink hover:bg-well'
                        }`}
                      >
                        <span className="truncate">{stack}</span>
                        {active && (
                          <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Group Toggle */}
          <div
            className="inline-flex rounded-lg border border-border-stone bg-well p-0.5"
            role="group"
            aria-label="Filter by project group"
          >
            {GROUP_OPTIONS.map((opt) => {
              const active = groupFilter === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setGroupFilter(opt.id)}
                  className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                    active
                      ? 'bg-surface text-ink shadow-xs'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {hasActiveFilters && (
          <button
            type="button"
            onClick={resetAllFilters}
            className="inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-semibold text-[#2F4858] hover:bg-well"
          >
            <RotateCcw className="h-3 w-3" aria-hidden="true" />
            Clear filters
          </button>
        )}
      </div>

      {/* Results Grid or Empty State */}
      {matchedProjects.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border-strong bg-surface p-12 text-center">
          <CircleDashed
            className="mx-auto mb-2.5 h-7 w-7 text-ink-subtle"
            aria-hidden="true"
          />
          <h2 className="text-base font-semibold text-ink">
            No projects match the selected filter combination
          </h2>
          <p className="mt-1 text-xs text-ink-muted">
            Try switching project group to All or resetting your tech-stack
            filters to browse every available brief.
          </p>
          <button
            type="button"
            onClick={resetAllFilters}
            className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-brand px-4 py-2 text-xs font-semibold text-white hover:bg-brand-hover"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Reset Filter
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {matchedProjects.map((project) => {
            const budget = normalizeGroundedValue(project.budget);
            const deadline = normalizeGroundedValue(project.deadline);
            return (
              <button
                key={project.id}
                type="button"
                onClick={() => onOpenProject(project.id)}
                className="group flex flex-col justify-between gap-4 rounded-xl border border-border-stone bg-surface p-5 text-left shadow-[0_1px_2px_rgba(27,27,24,0.03)] transition-colors hover:border-brand"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded-full border border-border-stone bg-well px-2 py-0.5 font-mono text-[10px] font-semibold uppercase text-ink-muted">
                          {getProjectGroupLabel(project.group)}
                        </span>
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[10.5px] font-semibold ${
                            project.status === 'Verified' ||
                            project.status === 'Active' ||
                            project.status === 'Completed'
                              ? 'border-confirmed-border/70 bg-confirmed-bg text-confirmed'
                              : project.status === 'Upcoming'
                                ? 'border-[#c4d0da] bg-[#eef2f5] text-[#2F4858]'
                                : project.status === 'In Review'
                                  ? 'border-unclear-border/70 bg-unclear-bg text-unclear'
                                  : 'border-missing-border/70 bg-missing-bg text-missing'
                          }`}
                        >
                          {project.status}
                        </span>
                        <span className="rounded border border-border-stone bg-well px-1.5 py-0.5 font-mono text-[10px] font-semibold text-ink-muted">
                          {project.revision}
                        </span>
                      </div>
                      <h2 className="text-[16px] font-semibold text-ink group-hover:text-brand">
                        {project.name}
                      </h2>
                      <p className="font-mono text-[11px] text-ink-subtle">
                        {project.client}
                      </p>
                    </div>
                    <ArrowRight
                      className="mt-1 h-4 w-4 shrink-0 text-ink-subtle transition-transform group-hover:translate-x-0.5 group-hover:text-brand"
                      aria-hidden="true"
                    />
                  </div>

                  {/* Tech Stack Pills */}
                  <div className="flex flex-wrap gap-1.5">
                    {project.techStack.length > 0 ? (
                      project.techStack.map((tech) => {
                        const isMatched = selectedSet.has(tech.toLowerCase());
                        return (
                          <span
                            key={tech}
                            className={`rounded-md border px-2 py-0.5 font-mono text-[11px] font-medium ${
                              isMatched
                                ? 'border-brand bg-brand-soft font-semibold text-brand'
                                : 'border-border-stone bg-[#FAF8F4] text-ink'
                            }`}
                          >
                            {tech}
                          </span>
                        );
                      })
                    ) : (
                      <span className="rounded bg-[#F2ECE1] px-2 py-0.5 font-mono text-[11px] font-medium text-[#7A6A4F]">
                        Tech stack: {TO_BE_CONFIRMED}
                      </span>
                    )}
                  </div>
                </div>

                {/* Metadata Footer */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border-stone pt-3 font-mono text-[11px] text-ink-muted">
                  <span className="inline-flex items-center gap-1">
                    <DollarSign className="h-3 w-3 text-ink-subtle" aria-hidden="true" />
                    {budget === TO_BE_CONFIRMED ? (
                      <span className="rounded bg-[#F2ECE1] px-1.5 py-0 text-[#7A6A4F]">
                        {budget}
                      </span>
                    ) : (
                      budget
                    )}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="h-3 w-3 text-ink-subtle" aria-hidden="true" />
                    {deadline === TO_BE_CONFIRMED ? (
                      <span className="rounded bg-[#F2ECE1] px-1.5 py-0 text-[#7A6A4F]">
                        {deadline}
                      </span>
                    ) : (
                      deadline
                    )}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
