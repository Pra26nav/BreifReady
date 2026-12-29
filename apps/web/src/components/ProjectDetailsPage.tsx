import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Bot,
  Calendar,
  CheckCircle2,
  CircleDashed,
  Code2,
  DollarSign,
  FileSignature,
  FileSearch,
  Layers,
  MessageSquare,
  UserCheck,
  Users,
} from 'lucide-react';
import {
  MISSING_DECISION_KEYS,
  ROLE_PRESETS,
  TO_BE_CONFIRMED,
  type ReviewPayload,
} from '@briefready/analyzer';
import type { OrgRole } from '../lib/organizations';
import type { ChatMessage } from '../lib/chatStore';
import type { BotMessage } from '../lib/projectBot';
import {
  getProjectGroupLabel,
  normalizeGroundedValue,
  type ProjectGroup,
  type ProjectRecord,
  type ServiceAgreement,
} from '../lib/projectsStore';
import { ServiceAgreementCard } from './ServiceAgreementCard';
import { ProjectChatPanel } from './ProjectChatPanel';
import { ProjectBotPanel } from './ProjectBotPanel';

interface ProjectDetailsPageProps {
  project: ProjectRecord | null;
  reviewPayload?: ReviewPayload | null;
  chatMessages: ChatMessage[];
  botHistory: BotMessage[];
  senderName: string;
  senderRole: OrgRole;
  requestedTab?: 'overview' | 'agreement' | 'chat' | 'ask' | null;
  requestedTabNonce?: number;
  onSendMessage: (msg: Omit<ChatMessage, 'id' | 'timestamp'>) => void;
  onUpdateBotHistory: (projectId: string, next: BotMessage[]) => void;
  onSendToReingest: (project: ProjectRecord, message: ChatMessage) => void;
  onBackToWorkspace: () => void;
  onOpenInReview: (project: ProjectRecord) => void;
  onUpdateAgreement: (projectId: string, agreement: ServiceAgreement) => void;
  onMoveGroup: (projectId: string, nextGroup: ProjectGroup) => void;
  onNotify: (text: string, kind?: 'success' | 'error') => void;
}

function UnresolvedBadge() {
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-missing-border/70 bg-missing-bg px-2.5 py-0.5 font-mono text-[11px] font-semibold text-missing">
      <CircleDashed className="h-3 w-3" aria-hidden="true" />
      {TO_BE_CONFIRMED}
    </span>
  );
}

export function ProjectDetailsPage({
  project,
  reviewPayload,
  chatMessages,
  botHistory,
  senderName,
  senderRole,
  requestedTab,
  requestedTabNonce,
  onSendMessage,
  onUpdateBotHistory,
  onSendToReingest,
  onBackToWorkspace,
  onOpenInReview,
  onUpdateAgreement,
  onMoveGroup,
  onNotify,
}: ProjectDetailsPageProps) {
  const [activeTab, setActiveTab] = useState<
    'overview' | 'agreement' | 'chat' | 'ask'
  >('overview');

  useEffect(() => {
    if (requestedTab) {
      setActiveTab(requestedTab);
    }
  }, [requestedTab, requestedTabNonce]);

  if (!project) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center sm:px-6">
        <div className="rounded-2xl border border-border-stone bg-surface p-10 shadow-xs">
          <h1 className="font-serif text-2xl font-bold text-ink">
            Project not found
          </h1>
          <p className="mt-2 text-sm text-ink-muted">
            The requested project ID does not exist in this workspace store.
          </p>
          <button
            type="button"
            onClick={onBackToWorkspace}
            className="mt-5 inline-flex items-center gap-1.5 rounded-lg bg-brand px-4 py-2 text-xs font-semibold text-white hover:bg-brand-hover"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Back to Workspace
          </button>
        </div>
      </div>
    );
  }

  const budget = normalizeGroundedValue(project.budget);
  const deadline = normalizeGroundedValue(project.deadline);
  const summary = normalizeGroundedValue(project.summary);
  const contentOwner = normalizeGroundedValue(project.contentOwner);
  const presetInfo = ROLE_PRESETS[project.preset];

  const isBudgetConfirmed = budget !== TO_BE_CONFIRMED;
  const isDeadlineConfirmed = deadline !== TO_BE_CONFIRMED;
  const isSummaryConfirmed = summary !== TO_BE_CONFIRMED;
  const isOwnerConfirmed = contentOwner !== TO_BE_CONFIRMED;
  const hasTechStack = project.techStack.length > 0;

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-7 sm:px-6">
      {/* Top Action Bar */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBackToWorkspace}
          className="inline-flex items-center gap-1.5 rounded-lg border border-border-strong bg-surface px-3.5 py-2 text-xs font-semibold text-ink hover:bg-well"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to Workspace
        </button>

        <button
          type="button"
          onClick={() => onOpenInReview(project)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-4 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-brand-hover"
        >
          <FileSearch className="h-3.5 w-3.5" aria-hidden="true" />
          Open in BriefReady Review
        </button>
      </div>

      {/* Header Card */}
      <header className="no-print rounded-2xl border border-border-stone bg-surface p-6 shadow-[0_1px_2px_rgba(27,27,24,0.03)]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`rounded-full border px-2.5 py-0.5 font-mono text-[10.5px] font-semibold uppercase tracking-wide ${
                project.group === 'live' || project.group === 'completed'
                  ? 'border-confirmed-border/70 bg-confirmed-bg text-confirmed'
                  : project.group === 'upcoming'
                    ? 'border-[#c4d0da] bg-[#eef2f5] text-[#2F4858]'
                    : 'border-border-strong bg-well text-ink-muted'
              }`}
            >
              {getProjectGroupLabel(project.group)}
            </span>
            <span
              className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                project.status === 'Verified' ||
                project.status === 'Active' ||
                project.status === 'Completed'
                  ? 'border-confirmed-border/70 bg-confirmed-bg text-confirmed'
                  : project.status === 'In Review'
                    ? 'border-unclear-border/70 bg-unclear-bg text-unclear'
                    : project.status === 'Upcoming'
                      ? 'border-[#c4d0da] bg-[#eef2f5] text-[#2F4858]'
                      : 'border-missing-border/70 bg-missing-bg text-missing'
              }`}
            >
              {project.status}
            </span>
            <span className="rounded border border-border-stone bg-well px-2 py-0.5 font-mono text-[10.5px] font-semibold text-ink-muted">
              {project.revision}
            </span>
          </div>

          {/* Quick Move Lifecycle Action */}
          <div
            className="inline-flex items-center gap-1 rounded-lg border border-border-stone bg-well p-1"
            role="group"
            aria-label="Move project lifecycle group"
          >
            <span className="px-1.5 font-mono text-[10px] font-medium uppercase tracking-wide text-ink-subtle">
              Move:
            </span>
            {(
              [
                { id: 'live', label: 'Live' },
                { id: 'upcoming', label: 'Watchlist' },
                { id: 'completed', label: 'History' },
              ] as const
            ).map((opt) => {
              const active = project.group === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onMoveGroup(project.id, opt.id)}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                    active
                      ? 'border border-border-strong bg-surface text-ink shadow-xs'
                      : 'border border-transparent text-ink-muted hover:text-ink'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        <h1 className="mt-3 font-serif text-3xl font-bold tracking-tight text-ink">
          {project.name}
        </h1>
        <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-xs text-ink-subtle">
          <span>
            Client / Org: <span className="text-ink-muted">{project.client}</span>
          </span>
          {project.group === 'completed' && (
            <span>
              Completed:{' '}
              <span className="text-confirmed">
                {normalizeGroundedValue(project.completedAt)}
              </span>
            </span>
          )}
          {project.group === 'upcoming' && (
            <span>
              Target Start:{' '}
              <span className="text-[#2F4858]">
                {normalizeGroundedValue(project.targetStart)}
              </span>
            </span>
          )}
        </div>

        {/* Overview vs Service Agreement Tabs */}
        <div
          role="tablist"
          aria-label="Project detail sections"
          className="mt-5 flex items-center gap-5 border-t border-border-stone pt-3"
        >
          <button
            role="tab"
            aria-selected={activeTab === 'overview'}
            type="button"
            onClick={() => setActiveTab('overview')}
            className={`border-b-2 pb-1.5 text-xs font-semibold transition-colors ${
              activeTab === 'overview'
                ? 'border-brand text-ink'
                : 'border-transparent text-ink-muted hover:text-ink'
            }`}
          >
            Overview &amp; Readiness
          </button>
          <button
            role="tab"
            aria-selected={activeTab === 'agreement'}
            type="button"
            onClick={() => setActiveTab('agreement')}
            className={`inline-flex items-center gap-1.5 border-b-2 pb-1.5 text-xs font-semibold transition-colors ${
              activeTab === 'agreement'
                ? 'border-[#2F4858] text-[#1E2E36]'
                : 'border-transparent text-ink-muted hover:text-ink'
            }`}
          >
            <FileSignature className="h-3.5 w-3.5" aria-hidden="true" />
            Service Agreement
          </button>
          <button
            role="tab"
            aria-selected={activeTab === 'chat'}
            type="button"
            onClick={() => setActiveTab('chat')}
            className={`inline-flex items-center gap-1.5 border-b-2 pb-1.5 text-xs font-semibold transition-colors ${
              activeTab === 'chat'
                ? 'border-brand text-ink'
                : 'border-transparent text-ink-muted hover:text-ink'
            }`}
          >
            <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
            Messages / Chat
            <span className="rounded bg-well px-1.5 py-0 font-mono text-[10px] font-semibold text-ink-muted">
              {chatMessages.length}
            </span>
          </button>
          <button
            role="tab"
            aria-selected={activeTab === 'ask'}
            type="button"
            onClick={() => setActiveTab('ask')}
            className={`inline-flex items-center gap-1.5 border-b-2 pb-1.5 text-xs font-semibold transition-colors ${
              activeTab === 'ask'
                ? 'border-[#2F4858] text-[#1E2E36]'
                : 'border-transparent text-ink-muted hover:text-ink'
            }`}
          >
            <Bot className="h-3.5 w-3.5" aria-hidden="true" />
            Ask Document
          </button>
        </div>
      </header>

      {activeTab === 'ask' ? (
        <ProjectBotPanel
          project={project}
          reviewPayload={reviewPayload}
          history={botHistory}
          onUpdateHistory={(next) => onUpdateBotHistory(project.id, next)}
        />
      ) : activeTab === 'chat' ? (
        <ProjectChatPanel
          projectId={project.id}
          projectName={project.name}
          messages={chatMessages}
          senderName={senderName}
          senderRole={senderRole}
          onSendMessage={onSendMessage}
          onSendToReingest={(msg) => onSendToReingest(project, msg)}
        />
      ) : activeTab === 'agreement' ? (
        <ServiceAgreementCard
          project={project}
          onUpdateAgreement={(next) => onUpdateAgreement(project.id, next)}
          onNotify={onNotify}
        />
      ) : (
        <>

      {/* Core Metadata Card */}
      <section
        aria-labelledby="core-metadata-heading"
        className="rounded-2xl border border-border-stone bg-surface p-6 shadow-[0_1px_2px_rgba(27,27,24,0.03)]"
      >
        <h2
          id="core-metadata-heading"
          className="mb-4 font-mono text-[11px] font-semibold uppercase tracking-wider text-ink-subtle"
        >
          Core Metadata
        </h2>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {/* Budget */}
          <div className="space-y-2 rounded-xl border border-border-stone bg-well/55 p-4">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-ink-subtle">
              <DollarSign className="h-3.5 w-3.5" aria-hidden="true" />
              Budget
            </div>
            {isBudgetConfirmed ? (
              <p className="text-lg font-semibold text-ink">{budget}</p>
            ) : (
              <UnresolvedBadge />
            )}
          </div>

          {/* Deadline */}
          <div className="space-y-2 rounded-xl border border-border-stone bg-well/55 p-4">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-ink-subtle">
              <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
              Deadline
            </div>
            {isDeadlineConfirmed ? (
              <p className="font-mono text-base font-semibold text-ink">
                {deadline}
              </p>
            ) : (
              <UnresolvedBadge />
            )}
          </div>

          {/* Tech Stack */}
          <div className="space-y-2 rounded-xl border border-border-stone bg-well/55 p-4">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-ink-subtle">
              <Code2 className="h-3.5 w-3.5" aria-hidden="true" />
              Tech Stack
            </div>
            {hasTechStack ? (
              <div className="flex flex-wrap gap-1.5">
                {project.techStack.map((tech) => (
                  <span
                    key={tech}
                    className="rounded-md border border-border-stone bg-surface px-2 py-0.5 font-mono text-[11px] font-medium text-ink"
                  >
                    {tech}
                  </span>
                ))}
              </div>
            ) : (
              <UnresolvedBadge />
            )}
          </div>

          {/* Role Preset */}
          <div className="space-y-2 rounded-xl border border-border-stone bg-well/55 p-4">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-ink-subtle">
              <Layers className="h-3.5 w-3.5" aria-hidden="true" />
              Role Preset
            </div>
            <div>
              <span className="inline-flex rounded-md border border-brand/30 bg-brand-soft px-2 py-0.5 font-mono text-xs font-semibold text-brand">
                {project.preset}
              </span>
              <p className="mt-1 text-[11px] text-ink-muted">
                {presetInfo.name}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Scope & Ownership Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Summary & Team Ownership */}
        <section
          aria-labelledby="scope-ownership-heading"
          className="space-y-5 rounded-2xl border border-border-stone bg-surface p-6 shadow-[0_1px_2px_rgba(27,27,24,0.03)] lg:col-span-7"
        >
          <h2
            id="scope-ownership-heading"
            className="font-mono text-[11px] font-semibold uppercase tracking-wider text-ink-subtle"
          >
            Scope &amp; Ownership
          </h2>

          <div className="space-y-1.5">
            <h3 className="text-xs font-semibold text-ink">Summary</h3>
            {isSummaryConfirmed ? (
              <p className="text-sm leading-relaxed text-ink-muted">{summary}</p>
            ) : (
              <UnresolvedBadge />
            )}
          </div>

          <div className="space-y-1.5 border-t border-border-stone pt-4">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-ink">
              <UserCheck className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
              <span>content_owner</span>
            </div>
            {isOwnerConfirmed ? (
              <p className="text-sm font-medium text-ink">{contentOwner}</p>
            ) : (
              <UnresolvedBadge />
            )}
          </div>

          <div className="space-y-2.5 border-t border-border-stone pt-4">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-ink">
              <Users className="h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />
              Team Members &amp; Roles ({project.team.length})
            </div>
            <ul className="divide-y divide-border-stone rounded-xl border border-border-stone bg-well/40">
              {project.team.map((member) => (
                <li
                  key={member.id}
                  className="flex items-center justify-between gap-3 px-3.5 py-2.5"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-border-strong bg-surface text-[10px] font-bold text-ink"
                      aria-hidden="true"
                    >
                      {member.initials}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-ink">
                        {member.name}
                      </p>
                      <p className="truncate font-mono text-[10.5px] text-ink-subtle">
                        {member.email}
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 rounded-full border border-border-stone bg-surface px-2 py-0.5 font-mono text-[10px] font-semibold text-ink-muted">
                    {member.role}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Canonical Decision Readiness */}
        <section
          aria-labelledby="decision-readiness-heading"
          className="space-y-4 rounded-2xl border border-border-stone bg-surface p-6 shadow-[0_1px_2px_rgba(27,27,24,0.03)] lg:col-span-5"
        >
          <div className="flex items-center justify-between gap-2">
            <h2
              id="decision-readiness-heading"
              className="font-mono text-[11px] font-semibold uppercase tracking-wider text-ink-subtle"
            >
              Decision Readiness
            </h2>
            <span className="font-mono text-sm font-bold text-ink">
              {project.readinessScore}%
            </span>
          </div>

          <div
            className="h-2 w-full overflow-hidden rounded-full bg-well"
            role="progressbar"
            aria-valuenow={project.readinessScore}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={`Project readiness score ${project.readinessScore} percent`}
          >
            <div
              className={`h-full transition-all ${
                project.readinessScore >= 80
                  ? 'bg-confirmed'
                  : project.readinessScore >= 50
                    ? 'bg-unclear'
                    : 'bg-missing'
              }`}
              style={{ width: `${project.readinessScore}%` }}
            />
          </div>

          <ul className="space-y-2 pt-1">
            {MISSING_DECISION_KEYS.map((key) => {
              const ready = project.decisions[key];
              return (
                <li
                  key={key}
                  className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs ${
                    ready
                      ? 'border-confirmed-border/60 bg-confirmed-bg/70 text-confirmed'
                      : 'border-missing-border/60 bg-missing-bg/70 text-missing'
                  }`}
                >
                  <span className="font-mono font-semibold">{key}</span>
                  {ready ? (
                    <span className="inline-flex items-center gap-1 font-semibold">
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Ready
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 font-semibold">
                      <CircleDashed className="h-3.5 w-3.5" aria-hidden="true" />
                      {TO_BE_CONFIRMED}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      </div>
        </>
      )}
    </div>
  );
}
