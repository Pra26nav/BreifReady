import { useEffect, useState } from 'react';
import {
  Archive,
  Bookmark,
  BookmarkCheck,
  Building2,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Compass,
  FileText,
  FolderGit2,
  GraduationCap,
  Hash,
  LayoutGrid,
  LogIn,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  User,
  UserPen,
  X,
} from 'lucide-react';
import type { AuthUser } from '../lib/auth';
import type { UserProfile } from '../lib/onboardingStore';
import type { Organization } from '../lib/organizations';
import type { ProjectRecord, ProjectStatus } from '../lib/projectsStore';

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  user: AuthUser | null;
  userProfile?: UserProfile;
  activeOrg: Organization;
  projects: ProjectRecord[];
  activeProjectId: string | null;
  activeRoute:
    | 'workspace'
    | 'hub'
    | 'project_details'
    | 'projects_feed'
    | 'communications'
    | 'onboarding_profile'
    | 'onboarding_tech_stack';
  onSelectProject: (projectId: string) => void;
  onGoWorkspace: () => void;
  onGoHub: () => void;
  onGoProjectsFeed?: () => void;
  onGoCommunications?: () => void;
  onEditProfile?: () => void;
  onOpenSettings: () => void;
  onSignIn: () => void;
  onSignOut: () => void;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'BR';
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ''}${parts[1]![0] ?? ''}`.toUpperCase();
}

function statusDotClass(status: ProjectStatus): string {
  switch (status) {
    case 'Verified':
    case 'Completed':
      return 'bg-[#2f6b26]';
    case 'Active':
      return 'bg-[#5d823b]';
    case 'In Review':
      return 'bg-[#c97a49]';
    case 'Upcoming':
      return 'bg-[#5b6f82]';
    case 'Missing':
      return 'bg-[#b94a48]';
    default:
      return 'bg-[#9e9a8e]';
  }
}

function statusPillClass(status: ProjectStatus): string {
  switch (status) {
    case 'Verified':
    case 'Active':
    case 'Completed':
      return 'bg-confirmed-bg text-confirmed border-confirmed-border/60';
    case 'In Review':
      return 'bg-unclear-bg text-unclear border-unclear-border/60';
    case 'Upcoming':
      return 'bg-[#eef2f5] text-[#2F4858] border-[#c4d0da]';
    case 'Missing':
      return 'bg-missing-bg text-missing border-missing-border/60';
    default:
      return 'bg-well text-ink-muted border-border-stone';
  }
}

function SidebarContent({
  collapsed,
  onToggleCollapse,
  showMobileClose,
  onCloseMobile,
  user,
  userProfile,
  activeOrg,
  projects,
  activeProjectId,
  activeRoute,
  onSelectProject,
  onGoWorkspace,
  onGoHub,
  onGoProjectsFeed,
  onGoCommunications,
  onEditProfile,
  onOpenSettings,
  onSignIn,
  onSignOut,
}: Omit<SidebarProps, 'mobileOpen'> & { showMobileClose?: boolean }) {
  const [accountOpen, setAccountOpen] = useState(false);
  const [projectsOpen, setProjectsOpen] = useState(true);
  const [liveOpen, setLiveOpen] = useState(true);
  const [enrolledOpen, setEnrolledOpen] = useState(true);
  const [historyOpen, setHistoryOpen] = useState(true);
  const [watchlistOpen, setWatchlistOpen] = useState(true);

  const liveProjects = projects.filter((p) => p.group === 'live');
  const enrolledProjects = projects.filter((p) => p.group === 'enrolled');
  const historyProjects = projects.filter((p) => p.group === 'completed');
  const watchlistProjects = projects.filter((p) => p.group === 'upcoming');

  const displayName = user ? user.displayName : 'Guest Visitor';
  const displayEmail = user ? user.email : 'Try First mode · local session';
  const activeRole = user
    ? user.orgRoleLabel ??
      (user.role === 'agency_pm' || user.role === 'founder'
        ? 'Owner'
        : 'Reviewer')
    : 'Owner';

  const handleProjectClick = (id: string) => {
    onSelectProject(id);
    if (showMobileClose) onCloseMobile();
  };

  return (
    <div className="flex h-full flex-col bg-[#faf9f5] text-ink">
      {/* Top Bar: Brand mark / Collapse Toggle */}
      <div
        className={`flex h-[57px] shrink-0 items-center border-b border-border-stone px-3 ${
          collapsed ? 'justify-center' : 'justify-between'
        }`}
      >
        {!collapsed && (
          <button
            type="button"
            onClick={() => {
              onGoWorkspace();
              if (showMobileClose) onCloseMobile();
            }}
            className="inline-flex min-w-0 items-center gap-2 rounded-md px-1 py-1 hover:bg-well"
            title="BriefReady Review Workspace"
          >
            <span
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-brand text-white"
              aria-hidden="true"
            >
              <FileText className="h-3.5 w-3.5" />
            </span>
            <span className="truncate font-serif text-[16px] font-bold tracking-tight text-ink">
              BriefReady
            </span>
          </button>
        )}

        {showMobileClose ? (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation sidebar"
            className="rounded-md p-1.5 text-ink-muted hover:bg-well hover:text-ink"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        ) : (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-expanded={!collapsed}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="rounded-md p-1.5 text-ink-muted transition-colors hover:bg-well hover:text-ink"
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
            ) : (
              <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        )}
      </div>

      {/* Top Section: Account / Profile + Active Role & Org */}
      <div className="relative border-b border-border-stone p-2.5">
        <button
          type="button"
          onClick={() => setAccountOpen((v) => !v)}
          aria-expanded={accountOpen}
          title={
            collapsed
              ? `${displayName} (${activeRole}) · ${activeOrg.name}`
              : undefined
          }
          className={`flex w-full items-center gap-2.5 rounded-lg p-1.5 text-left transition-colors hover:bg-well ${
            collapsed ? 'justify-center' : ''
          } ${accountOpen ? 'bg-well' : ''}`}
        >
          <span
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-border-strong bg-surface text-[11px] font-bold text-ink"
            aria-hidden="true"
          >
            {user ? getInitials(user.displayName) : <User className="h-4 w-4" />}
          </span>

          {!collapsed && (
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-1.5">
                <span className="truncate text-[12.5px] font-semibold text-ink">
                  {displayName}
                </span>
                <span className="shrink-0 rounded-full border border-brand/25 bg-brand-soft px-1.5 py-0 font-mono text-[9.5px] font-semibold text-brand">
                  {activeRole}
                </span>
              </div>
              <p className="truncate font-mono text-[10.5px] text-ink-subtle">
                {displayEmail}
              </p>
              <div className="mt-1 flex items-center gap-1 text-[10.5px] text-ink-muted">
                <span
                  className="flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded text-[8px] font-bold text-white"
                  style={{ backgroundColor: activeOrg.badgeColor }}
                  aria-hidden="true"
                >
                  {activeOrg.initials}
                </span>
                <span className="truncate">{activeOrg.name}</span>
              </div>
            </div>
          )}
        </button>

        {/* Account Details Popover */}
        {accountOpen && (
          <div
            role="dialog"
            aria-label="Account details"
            className={`mt-2 space-y-2 rounded-xl border border-border-stone bg-surface p-3 shadow-lg ${
              collapsed ? 'fixed left-[72px] top-16 z-50 w-60' : 'w-full'
            }`}
          >
            <div className="space-y-0.5">
              <p className="text-xs font-semibold text-ink">{displayName}</p>
              <p className="truncate font-mono text-[10.5px] text-ink-subtle">
                {displayEmail}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 text-[10.5px]">
              <span className="rounded-full border border-brand/25 bg-brand-soft px-2 py-0.5 font-semibold text-brand">
                Role: {activeRole}
              </span>
              <span className="inline-flex items-center gap-1 rounded border border-border-stone bg-well px-1.5 py-0.5 font-mono text-ink-muted">
                <Building2 className="h-3 w-3" aria-hidden="true" />
                {activeOrg.name}
              </span>
              {userProfile?.qualification && (
                <span className="inline-flex items-center gap-1 rounded border border-confirmed-border/70 bg-confirmed-bg px-1.5 py-0.5 font-mono text-confirmed">
                  <GraduationCap className="h-3 w-3" aria-hidden="true" />
                  {userProfile.qualification}
                </span>
              )}
              {userProfile?.resume && (
                <span
                  className="inline-flex max-w-full items-center gap-1 truncate rounded border border-[#c4d0da] bg-[#eef2f5] px-1.5 py-0.5 font-mono text-[#2F4858]"
                  title={userProfile.resume.fileName}
                >
                  <FileText className="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span className="truncate">{userProfile.resume.fileName}</span>
                </span>
              )}
            </div>
            <div className="flex flex-col gap-1 border-t border-border-stone pt-2">
              {onEditProfile && (
                <button
                  type="button"
                  onClick={() => {
                    setAccountOpen(false);
                    onEditProfile();
                    if (showMobileClose) onCloseMobile();
                  }}
                  className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs font-medium text-ink hover:bg-well"
                >
                  <UserPen className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
                  {userProfile?.isComplete ? 'Edit Profile' : 'Complete Profile'}
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setAccountOpen(false);
                  onOpenSettings();
                  if (showMobileClose) onCloseMobile();
                }}
                className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs font-medium text-ink hover:bg-well"
              >
                <Settings className="h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />
                Workspace Settings
              </button>
              {user ? (
                <button
                  type="button"
                  onClick={() => {
                    setAccountOpen(false);
                    onSignOut();
                  }}
                  className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs font-medium text-missing hover:bg-missing-bg"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  Sign Out
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setAccountOpen(false);
                    onSignIn();
                    if (showMobileClose) onCloseMobile();
                  }}
                  className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs font-semibold text-brand hover:bg-brand-soft"
                >
                  <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
                  Sign In / Sign Up
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Middle Section: Expandable Projects Accordion */}
      <nav
        aria-label="Projects navigation"
        className="flex-1 space-y-2 overflow-y-auto px-2.5 py-3"
      >
        {!collapsed ? (
          <>
            <button
              type="button"
              onClick={() => setProjectsOpen((o) => !o)}
              aria-expanded={projectsOpen}
              className="flex w-full items-center justify-between rounded-md px-2 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-ink-subtle hover:bg-well hover:text-ink"
            >
              <span>Projects ({liveProjects.length + enrolledProjects.length})</span>
              {projectsOpen ? (
                <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </button>

            {projectsOpen && (
              <div className="space-y-3 pt-1">
                {/* Live Projects Sub-group */}
                <div className="space-y-1">
                  <button
                    type="button"
                    onClick={() => setLiveOpen((o) => !o)}
                    aria-expanded={liveOpen}
                    className="flex w-full items-center justify-between rounded-md px-2 py-1 text-[11.5px] font-semibold text-ink-muted hover:bg-well hover:text-ink"
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <FolderGit2 className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
                      Live Projects
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono text-[10px] text-ink-subtle">
                      {liveProjects.length}
                      {liveOpen ? (
                        <ChevronDown className="h-3 w-3" aria-hidden="true" />
                      ) : (
                        <ChevronRight className="h-3 w-3" aria-hidden="true" />
                      )}
                    </span>
                  </button>

                  {liveOpen && (
                    <ul className="space-y-0.5 pl-1">
                      {liveProjects.map((project) => {
                        const isActive =
                          activeRoute === 'project_details' &&
                          activeProjectId === project.id;
                        return (
                          <li key={project.id}>
                            <button
                              type="button"
                              onClick={() => handleProjectClick(project.id)}
                              aria-current={isActive ? 'page' : undefined}
                              className={`group flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left text-xs transition-colors ${
                                isActive
                                  ? 'bg-brand-soft font-semibold text-brand'
                                  : 'text-ink-muted hover:bg-well hover:text-ink'
                              }`}
                            >
                              <span className="flex min-w-0 items-center gap-2">
                                <span
                                  className={`h-2 w-2 shrink-0 rounded-full ${statusDotClass(project.status)}`}
                                  aria-hidden="true"
                                />
                                <span className="truncate">{project.name}</span>
                              </span>
                              <span
                                className={`shrink-0 rounded border px-1.5 py-0 font-mono text-[9px] font-semibold ${statusPillClass(project.status)}`}
                              >
                                {project.status}
                              </span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>

                {/* Enrolled Projects Sub-group */}
                <div className="space-y-1">
                  <button
                    type="button"
                    onClick={() => setEnrolledOpen((o) => !o)}
                    aria-expanded={enrolledOpen}
                    className="flex w-full items-center justify-between rounded-md px-2 py-1 text-[11.5px] font-semibold text-ink-muted hover:bg-well hover:text-ink"
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <BookmarkCheck
                        className="h-3.5 w-3.5 text-ink-subtle"
                        aria-hidden="true"
                      />
                      Enrolled Projects
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono text-[10px] text-ink-subtle">
                      {enrolledProjects.length}
                      {enrolledOpen ? (
                        <ChevronDown className="h-3 w-3" aria-hidden="true" />
                      ) : (
                        <ChevronRight className="h-3 w-3" aria-hidden="true" />
                      )}
                    </span>
                  </button>

                  {enrolledOpen && (
                    <ul className="space-y-0.5 pl-1">
                      {enrolledProjects.map((project) => {
                        const isActive =
                          activeRoute === 'project_details' &&
                          activeProjectId === project.id;
                        return (
                          <li key={project.id}>
                            <button
                              type="button"
                              onClick={() => handleProjectClick(project.id)}
                              aria-current={isActive ? 'page' : undefined}
                              className={`group flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left text-xs transition-colors ${
                                isActive
                                  ? 'bg-brand-soft font-semibold text-brand'
                                  : 'text-ink-muted hover:bg-well hover:text-ink'
                              }`}
                            >
                              <span className="flex min-w-0 items-center gap-2">
                                <span
                                  className={`h-2 w-2 shrink-0 rounded-full ${statusDotClass(project.status)}`}
                                  aria-hidden="true"
                                />
                                <span className="truncate">{project.name}</span>
                              </span>
                              <span
                                className={`shrink-0 rounded border px-1.5 py-0 font-mono text-[9px] font-semibold ${statusPillClass(project.status)}`}
                              >
                                {project.status}
                              </span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              </div>
            )}

            {/* History (Completed Projects) */}
            <div className="mt-3 border-t border-border-stone pt-2.5">
              <button
                type="button"
                onClick={() => setHistoryOpen((o) => !o)}
                aria-expanded={historyOpen}
                className="flex w-full items-center justify-between rounded-md px-2 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-ink-subtle hover:bg-well hover:text-ink"
              >
                <span className="inline-flex items-center gap-1.5">
                  <Archive className="h-3.5 w-3.5 text-confirmed" aria-hidden="true" />
                  History ({historyProjects.length})
                </span>
                {historyOpen ? (
                  <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </button>

              {historyOpen && (
                <ul className="mt-1 space-y-1 pl-1">
                  {historyProjects.length === 0 ? (
                    <li className="px-2 py-1 text-[11px] text-ink-subtle">
                      No completed projects yet.
                    </li>
                  ) : (
                    historyProjects.map((project) => {
                      const isActive =
                        activeRoute === 'project_details' &&
                        activeProjectId === project.id;
                      const doneDate =
                        project.completedAt &&
                        project.completedAt !== 'To be confirmed'
                          ? project.completedAt
                          : 'TBC';
                      return (
                        <li key={project.id}>
                          <button
                            type="button"
                            onClick={() => handleProjectClick(project.id)}
                            aria-current={isActive ? 'page' : undefined}
                            className={`flex w-full flex-col gap-1 rounded-lg px-2 py-1.5 text-left transition-colors ${
                              isActive
                                ? 'bg-brand-soft text-brand'
                                : 'text-ink-muted hover:bg-well hover:text-ink'
                            }`}
                          >
                            <span className="flex items-center gap-1.5 text-xs font-medium">
                              <CheckCircle2
                                className="h-3 w-3 shrink-0 text-confirmed"
                                aria-hidden="true"
                              />
                              <span className="truncate">{project.name}</span>
                            </span>
                            <span className="flex items-center justify-between gap-2 pl-4.5 font-mono text-[9.5px] text-ink-subtle">
                              <span>{doneDate}</span>
                              <span className="rounded border border-border-stone bg-surface px-1 py-0 font-semibold text-ink-muted">
                                {project.revision}
                              </span>
                            </span>
                          </button>
                        </li>
                      );
                    })
                  )}
                </ul>
              )}
            </div>

            {/* Watchlist (Upcoming Projects) */}
            <div className="mt-2 border-t border-border-stone pt-2.5">
              <button
                type="button"
                onClick={() => setWatchlistOpen((o) => !o)}
                aria-expanded={watchlistOpen}
                className="flex w-full items-center justify-between rounded-md px-2 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-ink-subtle hover:bg-well hover:text-ink"
              >
                <span className="inline-flex items-center gap-1.5">
                  <Bookmark className="h-3.5 w-3.5 text-[#2F4858]" aria-hidden="true" />
                  Watchlist ({watchlistProjects.length})
                </span>
                {watchlistOpen ? (
                  <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </button>

              {watchlistOpen && (
                <ul className="mt-1 space-y-1 pl-1">
                  {watchlistProjects.length === 0 ? (
                    <li className="px-2 py-1 text-[11px] text-ink-subtle">
                      No upcoming projects saved.
                    </li>
                  ) : (
                    watchlistProjects.map((project) => {
                      const isActive =
                        activeRoute === 'project_details' &&
                        activeProjectId === project.id;
                      const kickoff =
                        project.targetStart &&
                        project.targetStart !== 'To be confirmed'
                          ? project.targetStart
                          : 'TBC';
                      return (
                        <li key={project.id}>
                          <button
                            type="button"
                            onClick={() => handleProjectClick(project.id)}
                            aria-current={isActive ? 'page' : undefined}
                            className={`flex w-full flex-col gap-1 rounded-lg px-2 py-1.5 text-left transition-colors ${
                              isActive
                                ? 'bg-brand-soft text-brand'
                                : 'text-ink-muted hover:bg-well hover:text-ink'
                            }`}
                          >
                            <span className="flex items-center gap-1.5 text-xs font-medium">
                              <Clock
                                className="h-3 w-3 shrink-0 text-[#2F4858]"
                                aria-hidden="true"
                              />
                              <span className="truncate">{project.name}</span>
                            </span>
                            <span className="flex items-center justify-between gap-2 pl-4.5 font-mono text-[9.5px] text-ink-subtle">
                              <span>Start: {kickoff}</span>
                              {kickoff === 'TBC' && (
                                <span className="rounded bg-[#F2ECE1] px-1 py-0 font-semibold text-[#7A6A4F]">
                                  TBC
                                </span>
                              )}
                            </span>
                          </button>
                        </li>
                      );
                    })
                  )}
                </ul>
              )}
            </div>

            {onGoCommunications && (
              <div className="mt-3 border-t border-border-stone pt-3">
                <button
                  type="button"
                  data-testid="sidebar-communications-btn"
                  onClick={() => {
                    onGoCommunications();
                    if (showMobileClose) onCloseMobile();
                  }}
                  aria-current={
                    activeRoute === 'communications' ? 'page' : undefined
                  }
                  className={`flex w-full items-center gap-2 rounded-lg px-2 py-2 text-xs font-semibold transition-colors ${
                    activeRoute === 'communications'
                      ? 'bg-[#EBF2EE] text-[#1E4D36]'
                      : 'text-[#2F4858] hover:bg-well hover:text-[#1E4D36]'
                  }`}
                >
                  <Hash className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">Communications</span>
                </button>
              </div>
            )}
          </>
        ) : (
          /* Collapsed Icon Rail with Hover Tooltips */
          <div className="flex flex-col items-center gap-1.5">
            {liveProjects.map((project) => {
              const isActive =
                activeRoute === 'project_details' &&
                activeProjectId === project.id;
              return (
                <button
                  key={project.id}
                  type="button"
                  onClick={() => handleProjectClick(project.id)}
                  aria-label={`${project.name} (Live · ${project.status})`}
                  aria-current={isActive ? 'page' : undefined}
                  title={`${project.name} — Live · ${project.status}`}
                  className={`relative flex h-9 w-9 items-center justify-center rounded-lg border text-[10.5px] font-bold transition-colors ${
                    isActive
                      ? 'border-brand bg-brand text-white'
                      : 'border-border-stone bg-surface text-ink hover:border-brand hover:bg-brand-soft hover:text-brand'
                  }`}
                >
                  {project.name
                    .split(/\s+/)
                    .slice(0, 2)
                    .map((w) => w[0] ?? '')
                    .join('')
                    .toUpperCase()}
                  <span
                    className={`absolute -right-0.5 -bottom-0.5 h-2.5 w-2.5 rounded-full border-2 border-[#faf9f5] ${statusDotClass(project.status)}`}
                    aria-hidden="true"
                  />
                </button>
              );
            })}

            <span className="my-1 h-px w-6 bg-border-stone" aria-hidden="true" />

            {enrolledProjects.map((project) => {
              const isActive =
                activeRoute === 'project_details' &&
                activeProjectId === project.id;
              return (
                <button
                  key={project.id}
                  type="button"
                  onClick={() => handleProjectClick(project.id)}
                  aria-label={`${project.name} (Enrolled · ${project.status})`}
                  aria-current={isActive ? 'page' : undefined}
                  title={`${project.name} — Enrolled · ${project.status}`}
                  className={`relative flex h-9 w-9 items-center justify-center rounded-lg border text-[10.5px] font-bold transition-colors ${
                    isActive
                      ? 'border-brand bg-brand text-white'
                      : 'border-border-stone bg-well text-ink-muted hover:border-brand hover:text-brand'
                  }`}
                >
                  {project.name
                    .split(/\s+/)
                    .slice(0, 2)
                    .map((w) => w[0] ?? '')
                    .join('')
                    .toUpperCase()}
                  <span
                    className={`absolute -right-0.5 -bottom-0.5 h-2.5 w-2.5 rounded-full border-2 border-[#faf9f5] ${statusDotClass(project.status)}`}
                    aria-hidden="true"
                  />
                </button>
              );
            })}

            {/* Compact History & Watchlist rail indicators with tooltips */}
            <span className="my-1 h-px w-6 bg-border-stone" aria-hidden="true" />

            <button
              type="button"
              onClick={() => {
                if (historyProjects[0]) handleProjectClick(historyProjects[0].id);
              }}
              disabled={historyProjects.length === 0}
              aria-label={`History (${historyProjects.length} completed)`}
              title={`History — ${historyProjects.length} completed: ${historyProjects.map((p) => p.name).join(', ') || 'None'}`}
              className={`relative flex h-9 w-9 items-center justify-center rounded-lg border transition-colors disabled:opacity-40 ${
                activeRoute === 'project_details' &&
                historyProjects.some((p) => p.id === activeProjectId)
                  ? 'border-confirmed bg-confirmed-bg text-confirmed'
                  : 'border-border-stone bg-surface text-confirmed hover:border-confirmed hover:bg-confirmed-bg'
              }`}
            >
              <Archive className="h-4 w-4" aria-hidden="true" />
              <span className="absolute -right-1 -top-1 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-confirmed px-0.5 font-mono text-[8.5px] font-bold text-white">
                {historyProjects.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (watchlistProjects[0])
                  handleProjectClick(watchlistProjects[0].id);
              }}
              disabled={watchlistProjects.length === 0}
              aria-label={`Watchlist (${watchlistProjects.length} upcoming)`}
              title={`Watchlist — ${watchlistProjects.length} upcoming: ${watchlistProjects.map((p) => p.name).join(', ') || 'None'}`}
              className={`relative flex h-9 w-9 items-center justify-center rounded-lg border transition-colors disabled:opacity-40 ${
                activeRoute === 'project_details' &&
                watchlistProjects.some((p) => p.id === activeProjectId)
                  ? 'border-[#2F4858] bg-[#eef2f5] text-[#2F4858]'
                  : 'border-border-stone bg-surface text-[#2F4858] hover:border-[#2F4858] hover:bg-[#eef2f5]'
              }`}
            >
              <Bookmark className="h-4 w-4" aria-hidden="true" />
              <span className="absolute -right-1 -top-1 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-[#2F4858] px-0.5 font-mono text-[8.5px] font-bold text-white">
                {watchlistProjects.length}
              </span>
            </button>

            {onGoCommunications && (
              <button
                type="button"
                onClick={() => {
                  onGoCommunications();
                  if (showMobileClose) onCloseMobile();
                }}
                aria-label="Communications"
                aria-current={
                  activeRoute === 'communications' ? 'page' : undefined
                }
                title="Communications — Community, Team & Client channels"
                className={`flex h-9 w-9 items-center justify-center rounded-lg border transition-colors ${
                  activeRoute === 'communications'
                    ? 'border-[#1E4D36] bg-[#1E4D36] text-white'
                    : 'border-border-stone bg-surface text-[#2F4858] hover:border-[#1E4D36] hover:bg-[#EBF2EE] hover:text-[#1E4D36]'
                }`}
              >
                <Hash className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>
        )}
      </nav>

      {/* Footer Quick Links */}
      <div className="shrink-0 space-y-1 border-t border-border-stone p-2.5">
        <button
          type="button"
          onClick={() => {
            onGoWorkspace();
            if (showMobileClose) onCloseMobile();
          }}
          aria-current={activeRoute === 'workspace' ? 'page' : undefined}
          title="BriefReady Review Workspace"
          className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-semibold transition-colors ${
            collapsed ? 'justify-center' : ''
          } ${
            activeRoute === 'workspace'
              ? 'bg-brand-soft text-brand'
              : 'text-ink-muted hover:bg-well hover:text-ink'
          }`}
        >
          <FileText className="h-4 w-4 shrink-0" aria-hidden="true" />
          {!collapsed && <span className="truncate">Review Workspace</span>}
        </button>

        <button
          type="button"
          onClick={() => {
            onGoHub();
            if (showMobileClose) onCloseMobile();
          }}
          aria-current={activeRoute === 'hub' ? 'page' : undefined}
          title="Workspace Hub"
          className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-semibold transition-colors ${
            collapsed ? 'justify-center' : ''
          } ${
            activeRoute === 'hub'
              ? 'bg-brand-soft text-brand'
              : 'text-ink-muted hover:bg-well hover:text-ink'
          }`}
        >
          <LayoutGrid className="h-4 w-4 shrink-0" aria-hidden="true" />
          {!collapsed && <span className="truncate">Workspace Hub</span>}
        </button>

        {onGoProjectsFeed && (
          <button
            type="button"
            onClick={() => {
              onGoProjectsFeed();
              if (showMobileClose) onCloseMobile();
            }}
            aria-current={activeRoute === 'projects_feed' ? 'page' : undefined}
            title="Discover Projects"
            className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-semibold transition-colors ${
              collapsed ? 'justify-center' : ''
            } ${
              activeRoute === 'projects_feed'
                ? 'bg-brand-soft text-brand'
                : 'text-ink-muted hover:bg-well hover:text-ink'
            }`}
          >
            <Compass className="h-4 w-4 shrink-0" aria-hidden="true" />
            {!collapsed && <span className="truncate">Discover Projects</span>}
          </button>
        )}
      </div>
    </div>
  );
}

export function Sidebar(props: SidebarProps) {
  useEffect(() => {
    if (!props.mobileOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') props.onCloseMobile();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [props.mobileOpen, props.onCloseMobile]);

  return (
    <>
      {/* Desktop Sticky Collapsible Rail */}
      <aside
        aria-label="Primary sidebar navigation"
        className={`no-print sticky top-0 hidden h-screen shrink-0 border-r border-border-stone transition-[width] duration-200 ease-in-out lg:block ${
          props.collapsed ? 'w-[64px]' : 'w-[240px]'
        }`}
      >
        <SidebarContent {...props} />
      </aside>

      {/* Mobile / Narrow-Viewport Drawer */}
      {props.mobileOpen && (
        <div
          className="no-print fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
        >
          <button
            type="button"
            aria-label="Close navigation drawer"
            onClick={props.onCloseMobile}
            className="fixed inset-0 bg-[#1b1b18]/45 backdrop-blur-[1px]"
          />
          <aside className="relative z-10 h-full w-[264px] max-w-[85vw] border-r border-border-stone shadow-2xl">
            <SidebarContent
              {...props}
              collapsed={false}
              showMobileClose
            />
          </aside>
        </div>
      )}
    </>
  );
}
