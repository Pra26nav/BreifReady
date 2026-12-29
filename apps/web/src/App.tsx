import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react';
import {
  Bookmark,
  Bot,
  CheckCircle2,
  Eraser,
  Lock,
  MailPlus,
  MessageSquare,
  PanelLeft,
  Play,
  WifiOff,
  X,
} from 'lucide-react';
import {
  ROLE_PRESETS,
  ROLE_PRESET_LIST,
  runDeterministicAdversarialCritic,
  type AdversarialCheckReport,
  type AdversarialFinding,
  type AuditEntry,
  type BriefDeliverableItem,
  type BriefScopeItem,
  type ExtractedItem,
  type PrioritizedQuestion,
  type ReviewPayload,
  type RolePreset,
  type VagueFlag,
} from '@briefready/analyzer';
import {
  loadSimulateApiOff,
  runExtraction,
  runReingest,
  runSelfCheck,
  saveSimulateApiOff,
  type ExecutionMode,
  type TransportMode,
} from './lib/api';
import {
  clearAuthUser,
  loadAuthUser,
  loadDefaultPreset,
  loadSavedBriefs,
  saveAuthUser,
  saveBriefSnapshot,
  saveDefaultPreset,
  type AuthUser,
  type GatedAction,
  type SavedBriefSnapshot,
} from './lib/auth';
import {
  copyTextToClipboard,
  formatEditedBriefAsMarkdown,
  formatEditedBriefAsPlainText,
} from './lib/formatters';
import { SAMPLE_REQUESTS, type SampleRequest } from './lib/samples';
import {
  SourceHighlighter,
  type SelectionTarget,
} from './components/SourceHighlighter';
import {
  ReviewFindingsPanel,
  type FindingsStatusFilter,
} from './components/ReviewFindingsPanel';
import { EditableBriefPanel } from './components/EditableBriefPanel';
import { EditableQuestionsPanel } from './components/EditableQuestionsPanel';
import { AuditLogPanel } from './components/AuditLogPanel';
import { DisagreementsPanel } from './components/DisagreementsPanel';
import { ClientReplyDrawer } from './components/ClientReplyDrawer';
import {
  loadWorkspaceStore,
  saveWorkspaceStore,
  scanCustomVagueTerms,
  type BriefRecord,
  type CustomVagueTerm,
  type OrgInvite,
  type Organization,
  type WorkspaceStore,
} from './lib/organizations';
import { ProjectBotPanel } from './components/ProjectBotPanel';
import {
  loadBotHistory,
  saveBotHistory,
  type BotHistoryStore,
  type BotMessage,
} from './lib/projectBot';
import { ProjectChatPanel } from './components/ProjectChatPanel';
import {
  appendChatMessage,
  getMessagesForProject,
  loadChatStore,
  saveChatStore,
  type ChatMessage,
  type ChatStore,
} from './lib/chatStore';
import { OnboardingProfilePage } from './components/OnboardingProfilePage';
import { OnboardingTechStackPage } from './components/OnboardingTechStackPage';
import { ProjectsFeedPage } from './components/ProjectsFeedPage';
import {
  collectUniqueTechStacks,
  loadOnboardingStore,
  parseAppRoute,
  saveOnboardingStore,
  type AppRoute,
  type OnboardingStore,
  type UserProfile,
} from './lib/onboardingStore';
import { Sidebar } from './components/Sidebar';
import { ProjectDetailsPage } from './components/ProjectDetailsPage';
import {
  buildProjectPath,
  getProjectById,
  getProjectGroupLabel,
  loadProjectsStore,
  moveProjectToGroup,
  parseProjectIdFromPath,
  saveProjectsStore,
  type ProjectGroup,
  type ProjectRecord,
  type ServiceAgreement,
} from './lib/projectsStore';
import { BreadcrumbSwitchers } from './components/BreadcrumbSwitchers';
import { WorkspaceHub } from './components/WorkspaceHub';
import { CreateOrgModal } from './components/CreateOrgModal';
import { EmptyOrgState } from './components/EmptyOrgState';
import {
  WorkspaceSettingsModal,
  type SettingsTab,
} from './components/WorkspaceSettingsModal';
import { UserAvatarMenu } from './components/UserAvatarMenu';
import { NotificationsBell } from './components/NotificationsBell';
import { VoiceBriefAssistant } from './components/VoiceBriefAssistant';
import {
  appendNotification,
  loadNotificationsState,
  markAllNotificationsRead,
  markNotificationRead,
  saveNotificationsState,
  type NotificationItem,
  type NotificationsState,
} from './lib/notificationsStore';
import { FirstBriefTour, type TourStepIndex } from './components/FirstBriefTour';
import { AuthGate } from './components/AuthGate';
import { AuthModal } from './components/AuthModal';
import { ShareExportMenu } from './components/ShareExportMenu';
import { Toast, type ToastMessage } from './components/Toast';

type LeftView = 'edit' | 'highlights';
type RightTab = 'findings' | 'brief' | 'questions' | 'audit';

const TAB_ORDER: RightTab[] = ['findings', 'brief', 'questions', 'audit'];

interface ManualEditsTracker {
  title: boolean;
  summary: boolean;
  scopeEdited: boolean;
  deliverablesEdited: boolean;
  questionsEdited: boolean;
}

const EMPTY_EDITS: ManualEditsTracker = {
  title: false,
  summary: false,
  scopeEdited: false,
  deliverablesEdited: false,
  questionsEdited: false,
};

function countManualEdits(tracker: ManualEditsTracker): number {
  return (
    (tracker.title ? 1 : 0) +
    (tracker.summary ? 1 : 0) +
    (tracker.scopeEdited ? 1 : 0) +
    (tracker.deliverablesEdited ? 1 : 0) +
    (tracker.questionsEdited ? 1 : 0)
  );
}

export default function App() {
  // Multi-organization workspace state (persisted to localStorage)
  const [workspaceStore, setWorkspaceStore] = useState<WorkspaceStore>(() =>
    loadWorkspaceStore(),
  );
  const [activeView, setActiveView] = useState<'workspace' | 'hub'>('workspace');
  const [onboardingStore, setOnboardingStore] = useState<OnboardingStore>(() =>
    loadOnboardingStore(),
  );
  const [appRoute, setAppRoute] = useState<AppRoute>(() =>
    typeof window !== 'undefined'
      ? parseAppRoute(window.location.pathname)
      : { kind: 'workspace' },
  );
  const routeProjectId =
    appRoute.kind === 'project_details' ? appRoute.projectId : null;
  const setRouteProjectId = useCallback((projectId: string | null) => {
    setAppRoute(
      projectId !== null
        ? { kind: 'project_details', projectId }
        : { kind: 'workspace' },
    );
  }, []);

  const navigateToPath = useCallback((nextPath: string, nextRoute: AppRoute) => {
    setAppRoute(nextRoute);
    if (typeof window !== 'undefined' && window.location.pathname !== nextPath) {
      window.history.pushState(null, '', nextPath);
    }
  }, []);

  const updateOnboarding = useCallback(
    (updater: (prev: OnboardingStore) => OnboardingStore) => {
      setOnboardingStore((prev) => {
        const next = updater(prev);
        saveOnboardingStore(next);
        return next;
      });
    },
    [],
  );
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('briefready.sidebarCollapsed.v1') === '1';
    } catch {
      return false;
    }
  });
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState<boolean>(false);
  const [projectsList, setProjectsList] = useState<ProjectRecord[]>(() =>
    loadProjectsStore(),
  );
  const [chatStore, setChatStore] = useState<ChatStore>(() => loadChatStore());
  const [chatDrawerOpen, setChatDrawerOpen] = useState<boolean>(false);
  const [botHistoryStore, setBotHistoryStore] = useState<BotHistoryStore>(() =>
    loadBotHistory(),
  );
  const [botDrawerOpen, setBotDrawerOpen] = useState<boolean>(false);
  const [notificationsState, setNotificationsState] =
    useState<NotificationsState>(() => loadNotificationsState());
  const [detailsTabRequest, setDetailsTabRequest] = useState<{
    tab: 'overview' | 'agreement' | 'chat' | 'ask';
    nonce: number;
  } | null>(null);

  const pushNotification = useCallback((item: NotificationItem) => {
    setNotificationsState((prev) => {
      const next = appendNotification(prev, item);
      saveNotificationsState(next);
      return next;
    });
  }, []);

  const handleMarkAllNotificationsRead = useCallback(() => {
    setNotificationsState((prev) => {
      const next = markAllNotificationsRead(prev);
      saveNotificationsState(next);
      return next;
    });
  }, []);

  const handleUpdateBotHistory = useCallback(
    (projectId: string, next: BotMessage[]) => {
      setBotHistoryStore((prev) => {
        const updated = { ...prev, [projectId]: next };
        saveBotHistory(updated);
        return updated;
      });
    },
    [],
  );

  const handleSendChatMessage = useCallback(
    (msg: Omit<ChatMessage, 'id' | 'timestamp'>) => {
      const created: ChatMessage = {
        ...msg,
        id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: new Date().toISOString(),
      };
      setChatStore((prev) => {
        const next = appendChatMessage(prev, created);
        saveChatStore(next);
        return next;
      });
      if (msg.channel === 'client') {
        const targetProj = projectsList.find((p) => p.id === msg.projectId);
        pushNotification({
          id: `notif-chat-${created.id}`,
          projectId: msg.projectId,
          projectName: targetProj?.name ?? 'Active Project',
          kind: 'client_message',
          title: `New client channel note from ${msg.senderName}`,
          detail: msg.body.slice(0, 140),
          timestamp: created.timestamp,
          target: {
            type: 'project_details',
            projectId: msg.projectId,
            tab: 'chat',
          },
        });
      }
    },
    [projectsList, pushNotification],
  );

  const handleUpdateProjectAgreement = useCallback(
    (projectId: string, agreement: ServiceAgreement) => {
      setProjectsList((prev) => {
        const next = prev.map((proj) =>
          proj.id === projectId ? { ...proj, agreement } : proj,
        );
        saveProjectsStore(next);
        return next;
      });
    },
    [],
  );

  useEffect(() => {
    if (!chatDrawerOpen && !botDrawerOpen) return;
    const onKeyDown = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') {
        setChatDrawerOpen(false);
        setBotDrawerOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [chatDrawerOpen, botDrawerOpen]);

  useEffect(() => {
    const onPopState = () => {
      setAppRoute(parseAppRoute(window.location.pathname));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const toggleSidebarCollapse = useCallback(() => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(
          'briefready.sidebarCollapsed.v1',
          next ? '1' : '0',
        );
      } catch {
        // Ignore storage errors.
      }
      return next;
    });
  }, []);

  const navigateToHome = useCallback(
    (view: 'workspace' | 'hub') => {
      setActiveView(view);
      navigateToPath('/', { kind: 'workspace' });
    },
    [navigateToPath],
  );

  const navigateToProject = useCallback(
    (projectId: string) => {
      navigateToPath(buildProjectPath(projectId), {
        kind: 'project_details',
        projectId,
      });
    },
    [navigateToPath],
  );
  const [createOrgModalOpen, setCreateOrgModalOpen] = useState<boolean>(false);
  const [settingsOpen, setSettingsOpen] = useState<boolean>(false);
  const [settingsTab, setSettingsTab] = useState<SettingsTab>('general');
  const [tourOpen, setTourOpen] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('briefready.tourDismissed.v1') !== '1';
    } catch {
      return false;
    }
  });
  const [tourStep, setTourStep] = useState<TourStepIndex>(0);

  const activeOrg =
    workspaceStore.organizations.find(
      (o) => o.id === workspaceStore.activeOrgId,
    ) ?? workspaceStore.organizations[0]!;
  const orgBriefs = workspaceStore.briefs.filter(
    (b) => b.orgId === activeOrg.id,
  );
  const activeBrief =
    orgBriefs.find((b) => b.id === workspaceStore.activeBriefId) ??
    orgBriefs[0] ??
    null;

  const updateStore = useCallback(
    (updater: (prev: WorkspaceStore) => WorkspaceStore) => {
      setWorkspaceStore((prev) => {
        const next = updater(prev);
        saveWorkspaceStore(next);
        return next;
      });
    },
    [],
  );

  const initialSample = SAMPLE_REQUESTS[0]!;
  const [authUser, setAuthUser] = useState<AuthUser | null>(() => loadAuthUser());
  const [savedBriefs, setSavedBriefs] = useState<SavedBriefSnapshot[]>(() =>
    loadSavedBriefs(),
  );
  const [authModalOpen, setAuthModalOpen] = useState<boolean>(false);
  const [pendingAction, setPendingAction] = useState<GatedAction | null>(null);
  const [shareMenuOpen, setShareMenuOpen] = useState<boolean>(false);
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);

  const [preset, setPreset] = useState<RolePreset>(
    () =>
      activeBrief?.preset ??
      loadDefaultPreset() ??
      activeOrg.defaultPreset ??
      initialSample.defaultPreset,
  );
  const [activeSampleId, setActiveSampleId] = useState<SampleRequest['id'] | null>(
    activeBrief?.sampleId ?? initialSample.id,
  );
  const [rawRequest, setRawRequest] = useState<string>(
    activeBrief?.sourceText ?? initialSample.text,
  );
  const [analyzedText, setAnalyzedText] = useState<string>(
    activeBrief?.sourceText ?? initialSample.text,
  );
  const [payload, setPayload] = useState<ReviewPayload | null>(null);
  const [replyCount, setReplyCount] = useState<number>(0);
  const [auditLog, setAuditLog] = useState<AuditEntry[]>([]);
  const [isReplyDrawerOpen, setIsReplyDrawerOpen] = useState<boolean>(false);
  const [isMergingReply, setIsMergingReply] = useState<boolean>(false);

  // Editable brief state initialized from extraction payloads
  const [editedTitle, setEditedTitle] = useState<string>('');
  const [editedSummary, setEditedSummary] = useState<string>('');
  const [editedScopeItems, setEditedScopeItems] = useState<BriefScopeItem[]>([]);
  const [editedDeliverables, setEditedDeliverables] = useState<
    BriefDeliverableItem[]
  >([]);
  const [editedQuestions, setEditedQuestions] = useState<PrioritizedQuestion[]>(
    [],
  );
  const [manualEdits, setManualEdits] = useState<ManualEditsTracker>(EMPTY_EDITS);
  const manualEditsRef = useRef<ManualEditsTracker>(EMPTY_EDITS);

  const [transport, setTransport] = useState<TransportMode>('local');
  const [simulateApiOff, setSimulateApiOff] = useState<boolean>(() =>
    loadSimulateApiOff(),
  );
  const [executionMode, setExecutionMode] = useState<ExecutionMode>(() =>
    loadSimulateApiOff() ? 'OFFLINE_RULE_MODE' : 'LIVE_API',
  );
  const [offlineReason, setOfflineReason] = useState<string | null>(null);
  const [isExtracting, setIsExtracting] = useState<boolean>(false);
  const [leftView, setLeftView] = useState<LeftView>('highlights');
  const [rightTab, setRightTab] = useState<RightTab>('findings');
  const [findingsFilter, setFindingsFilter] =
    useState<FindingsStatusFilter>('all');
  const [selection, setSelection] = useState<SelectionTarget | null>(null);
  const selectionNonceRef = useRef<number>(0);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const tabRefs = useRef<Partial<Record<RightTab, HTMLButtonElement | null>>>({});

  const updateManualEdits = useCallback((next: ManualEditsTracker) => {
    manualEditsRef.current = next;
    setManualEdits(next);
  }, []);

  const markManualEdit = useCallback(
    (key: keyof ManualEditsTracker) => {
      if (manualEditsRef.current[key]) return;
      updateManualEdits({ ...manualEditsRef.current, [key]: true });
    },
    [updateManualEdits],
  );

  const showToast = useCallback(
    (text: string, kind: 'success' | 'error' = 'success') => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      setToast({ id: Date.now(), kind, text });
      toastTimerRef.current = window.setTimeout(() => {
        setToast(null);
        toastTimerRef.current = null;
      }, 3400);
    },
    [],
  );

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const applyPayloadRespectingEdits = useCallback(
    (next: ReviewPayload, preserveExisting: boolean): number => {
      const tracker = preserveExisting ? manualEditsRef.current : EMPTY_EDITS;
      let preserved = 0;

      if (tracker.title) preserved += 1;
      else setEditedTitle(next.briefDraft.projectTitle);

      if (tracker.summary) preserved += 1;
      else setEditedSummary(next.briefDraft.summary);

      if (tracker.scopeEdited) preserved += 1;
      else setEditedScopeItems(next.briefDraft.scopeItems.map((i) => ({ ...i })));

      if (tracker.deliverablesEdited) preserved += 1;
      else {
        setEditedDeliverables(
          next.briefDraft.deliverablesChecklist.map((d) => ({ ...d })),
        );
      }

      if (tracker.questionsEdited) preserved += 1;
      else setEditedQuestions(next.prioritizedQuestions.map((q) => ({ ...q })));

      if (!preserveExisting) {
        updateManualEdits(EMPTY_EDITS);
      }
      return preserved;
    },
    [updateManualEdits],
  );

  const executeExtraction = useCallback(
    async (
      text: string,
      targetPreset: RolePreset,
      opts?: {
        preserveEdits?: boolean;
        preserveRevision?: boolean;
        auditSource?: AuditEntry['source'];
        auditLabel?: string;
        toastOnDone?: string;
        targetBriefId?: string | null;
      },
    ) => {
      if (!text.trim()) return;
      const preserveEdits = opts?.preserveEdits ?? false;
      const preserveRevision = opts?.preserveRevision ?? preserveEdits;
      setIsExtracting(true);
      setSelection(null);
      try {
        const response = await runExtraction(text, targetPreset, {
          simulateApiOff,
        });
        const preservedCount = applyPayloadRespectingEdits(
          response.payload,
          preserveEdits,
        );
        setPayload(response.payload);
        setAnalyzedText(text);
        setTransport(response.transport);
        setExecutionMode(response.mode);
        setOfflineReason(response.fallbackReason);
        setLeftView('highlights');

        if (!preserveRevision) {
          setReplyCount(0);
        }
        if (!preserveEdits) {
          setFindingsFilter('all');
        }

        // Sync live counts back into the active BriefRecord in workspaceStore
        const briefIdToSync =
          opts?.targetBriefId !== undefined
            ? opts.targetBriefId
            : workspaceStore.activeBriefId;
        if (briefIdToSync) {
          updateStore((prev) => ({
            ...prev,
            briefs: prev.briefs.map((b) =>
              b.id === briefIdToSync
                ? {
                    ...b,
                    preset: targetPreset,
                    sourceText: text,
                    verifiedCount: response.payload.verification.validCount,
                    checkedCount: response.payload.verification.checkedCount,
                    confirmedCount: response.payload.confirmedItems.length,
                    unclearCount: response.payload.unclearItems.length,
                    missingCount: response.payload.missingItems.length,
                    updatedAt: new Date().toISOString(),
                    ...(preserveRevision ? {} : { revisionNumber: 0 }),
                    ...(preserveEdits
                      ? {}
                      : {
                          title:
                            response.payload.briefDraft.projectTitle ===
                            'To be confirmed'
                              ? b.title
                              : response.payload.briefDraft.projectTitle,
                        }),
                  }
                : b,
            ),
          }));
        }

        const presetInfo = ROLE_PRESETS[targetPreset];
        const source = opts?.auditSource ?? 'initial_extract';
        const entry: AuditEntry = {
          id: `audit-${source}-${Date.now()}`,
          timestamp: new Date().toISOString(),
          source,
          label:
            opts?.auditLabel ??
            (source === 'preset_change'
              ? `Preset → ${presetInfo.id}`
              : 'Initial extract'),
          summary:
            source === 'preset_change'
              ? `Switched to ${presetInfo.name}; re-prioritized missing decisions (${presetInfo.decisionPriorityOrder.slice(0, 3).join(', ')} first).`
              : `Extracted ${response.payload.confirmedItems.length} confirmed, ${response.payload.unclearItems.length} unclear, and ${response.payload.missingItems.length} missing items.`,
          flippedToConfirmedCount: 0,
          newVagueFlagsCount: response.payload.vagueFlags.length,
          remainingMissingCount: response.payload.missingItems.length,
          preservedManualEditsCount: preservedCount,
          details:
            source === 'preset_change'
              ? [
                  `Priority order: ${presetInfo.decisionPriorityOrder.join(' → ')}.`,
                  ...(preservedCount > 0
                    ? [
                        `Preserved ${preservedCount} manually edited section(s) untouched.`,
                      ]
                    : []),
                ]
              : [
                  `Model: ${response.payload.modelUsage.provider} / ${response.payload.modelUsage.model} (${response.payload.modelUsage.mode}).`,
                  `Execution mode: ${response.mode}${response.fallbackReason ? ` (${response.fallbackReason})` : ''}.`,
                  `Verification: ${response.payload.verification.validCount}/${response.payload.verification.checkedCount} quotes exact.`,
                ],
        };

        if (source === 'initial_extract' && !preserveEdits) {
          setAuditLog([Object.freeze(entry)]);
        } else {
          setAuditLog((prev) => [...prev, Object.freeze(entry)]);
        }

        if (opts?.toastOnDone) {
          showToast(opts.toastOnDone);
        }
      } catch {
        showToast('Extraction failed. Please try again.', 'error');
      } finally {
        setIsExtracting(false);
      }
    },
    [
      applyPayloadRespectingEdits,
      payload,
      showToast,
      simulateApiOff,
      updateStore,
      workspaceStore.activeBriefId,
    ],
  );

  const initialPresetRef = useRef<RolePreset>(preset);
  const initialTextRef = useRef<string>(rawRequest);
  const initialBriefIdRef = useRef<string | null>(activeBrief?.id ?? null);
  useEffect(() => {
    if (!initialTextRef.current.trim()) return;
    void executeExtraction(initialTextRef.current, initialPresetRef.current, {
      preserveEdits: false,
      preserveRevision: true,
      auditSource: 'initial_extract',
      targetBriefId: initialBriefIdRef.current,
    });
  }, [executeExtraction]);

  const isDirty = rawRequest !== analyzedText;

  const handlePresetChange = (nextPreset: RolePreset) => {
    if (nextPreset === preset) return;
    setPreset(nextPreset);
    const sourceText = analyzedText.trim() || rawRequest.trim();
    if (sourceText) {
      const preservedEdits = countManualEdits(manualEditsRef.current);
      void executeExtraction(sourceText, nextPreset, {
        preserveEdits: true,
        auditSource: 'preset_change',
        toastOnDone:
          preservedEdits > 0
            ? `Preset switched to ${nextPreset} (${preservedEdits} manual edit${preservedEdits === 1 ? '' : 's'} preserved).`
            : `Preset switched to ${nextPreset} — questions re-prioritized.`,
      });
    }
  };

  const handleLoadSample = (sample: SampleRequest) => {
    setActiveSampleId(sample.id);
    setPreset(sample.defaultPreset);
    setRawRequest(sample.text);
    void executeExtraction(sample.text, sample.defaultPreset, {
      preserveEdits: false,
      auditSource: 'initial_extract',
      auditLabel: `Sample: ${sample.label}`,
      toastOnDone: `Loaded "${sample.label}" and extracted review.`,
    });
  };

  const handleClear = () => {
    setActiveSampleId(null);
    setRawRequest('');
    setSelection(null);
    setLeftView('edit');
  };

  const handleToggleSimulateApiOff = useCallback(() => {
    setSimulateApiOff((prev) => {
      const next = !prev;
      saveSimulateApiOff(next);
      setExecutionMode(next ? 'OFFLINE_RULE_MODE' : 'LIVE_API');
      if (next) {
        setTransport('local');
        setOfflineReason(
          'Simulate API Off enabled — running deterministic rule-based analyzer offline.',
        );
      } else {
        setOfflineReason(null);
      }
      return next;
    });
  }, []);

  useEffect(() => {
    let cancelled = false;
    void runSelfCheck({ simulateApiOff }).then((check) => {
      if (cancelled) return;
      setExecutionMode(check.mode);
      setTransport(check.transport);
      setOfflineReason(check.reason);
    });
    return () => {
      cancelled = true;
    };
  }, [simulateApiOff]);

  const handleMergeClientReply = async (replyText: string) => {
    if (!payload) return;
    const nextReplyNum = replyCount + 1;
    setIsMergingReply(true);
    try {
      const response = await runReingest(
        {
          currentPayload: payload,
          currentSourceText: analyzedText,
          replyText,
          replyNumber: nextReplyNum,
          preset,
        },
        { simulateApiOff },
      );

      const preservedCount = applyPayloadRespectingEdits(
        response.result.payload,
        true,
      );

      setPayload(response.result.payload);
      setAnalyzedText(response.result.combinedSourceText);
      setRawRequest(response.result.combinedSourceText);
      setReplyCount(nextReplyNum);
      setTransport(response.transport);
      setExecutionMode(response.mode);
      setOfflineReason(response.fallbackReason);
      setIsReplyDrawerOpen(false);
      setLeftView('highlights');

      if (activeBrief) {
        updateStore((prev) => ({
          ...prev,
          briefs: prev.briefs.map((b) =>
            b.id === activeBrief.id
              ? {
                  ...b,
                  revisionNumber: nextReplyNum,
                  sourceText: response.result.combinedSourceText,
                  verifiedCount: response.result.payload.verification.validCount,
                  checkedCount:
                    response.result.payload.verification.checkedCount,
                  confirmedCount: response.result.payload.confirmedItems.length,
                  unclearCount: response.result.payload.unclearItems.length,
                  missingCount: response.result.payload.missingItems.length,
                  updatedAt: new Date().toISOString(),
                }
              : b,
          ),
        }));
      }

      const auditWithPreserved: AuditEntry = Object.freeze({
        ...response.result.auditEntry,
        preservedManualEditsCount: preservedCount,
        details: [
          ...response.result.auditEntry.details,
          ...(preservedCount > 0
            ? [
                `Preserved ${preservedCount} manually edited section(s) untouched.`,
              ]
            : []),
        ],
      });
      setAuditLog((prev) => [...prev, auditWithPreserved]);

      const firstResolved = response.result.resolvedItems[0];
      if (firstResolved && firstResolved.startOffset !== null) {
        triggerSelection({
          kind: 'extracted_item',
          key: firstResolved.id,
          startOffset: firstResolved.startOffset,
          endOffset: firstResolved.endOffset,
          status: firstResolved.status,
          label: firstResolved.label,
        });
      }

      showToast(
        response.result.resolvedItems.length > 0
          ? `Merged Reply #${nextReplyNum}: flipped ${response.result.resolvedItems.length} item${response.result.resolvedItems.length === 1 ? '' : 's'} to Confirmed.`
          : `Merged Reply #${nextReplyNum} into transcript.`,
      );

      const targetProject =
        projectsList.find((p) => p.linkedBriefId === activeBrief?.id) ??
        projectsList[0];

      if (response.result.resolvedItems.length > 0) {
        pushNotification({
          id: `notif-reingest-${Date.now()}`,
          projectId: targetProject?.id,
          projectName: editedTitle || targetProject?.name || 'Active Brief',
          kind: 'reingest_flip',
          title: `Re-Ingest #${nextReplyNum} flipped ${response.result.resolvedItems.length} item${response.result.resolvedItems.length === 1 ? '' : 's'} to Confirmed`,
          detail: response.result.resolvedItems
            .slice(0, 2)
            .map((item) => item.label)
            .join(' · '),
          timestamp: new Date().toISOString(),
          target: {
            type: 'workspace',
            rightTab: 'audit',
            briefId: activeBrief?.id,
          },
        });
      } else if (response.result.payload.missingItems.length > 0) {
        pushNotification({
          id: `notif-tbc-${Date.now()}`,
          projectId: targetProject?.id,
          projectName: editedTitle || targetProject?.name || 'Active Brief',
          kind: 'tbc_warning',
          title: `${response.result.payload.missingItems.length} To be confirmed item(s) still open`,
          detail: `Reply #${nextReplyNum} merged, but key decisions remain unconfirmed.`,
          timestamp: new Date().toISOString(),
          target: {
            type: 'workspace',
            rightTab: 'questions',
            briefId: activeBrief?.id,
          },
        });
      }
    } catch {
      showToast('Failed to merge client reply.', 'error');
    } finally {
      setIsMergingReply(false);
    }
  };

  const triggerSelection = (target: Omit<SelectionTarget, 'nonce'>) => {
    selectionNonceRef.current += 1;
    setSelection({ ...target, nonce: selectionNonceRef.current });
    setLeftView('highlights');
  };

  const handleSelectFlag = (_index: number, flag: VagueFlag) => {
    triggerSelection({
      kind: 'vague_flag',
      key: `${flag.term}:${flag.startOffset}:${flag.endOffset}`,
      startOffset: flag.startOffset,
      endOffset: flag.endOffset,
      label: flag.term,
    });
    setRightTab('findings');
  };

  const handleSelectItem = (item: ExtractedItem) => {
    triggerSelection({
      kind: 'extracted_item',
      key: item.id,
      startOffset: item.startOffset,
      endOffset: item.endOffset,
      status: item.status,
      label: item.label,
    });
    setRightTab('findings');
  };

  const handleCopyMarkdown = async () => {
    if (!payload) return;
    const md = formatEditedBriefAsMarkdown({
      projectTitle: editedTitle,
      summary: editedSummary,
      scopeItems: editedScopeItems,
      deliverablesChecklist: editedDeliverables,
      questions: editedQuestions,
      preset: payload.preset,
      modelUsage: payload.modelUsage,
    });
    const ok = await copyTextToClipboard(md);
    showToast(
      ok ? 'Copied edited brief as Markdown.' : 'Unable to copy to clipboard.',
      ok ? 'success' : 'error',
    );
  };

  const handleCopyPlainText = async () => {
    if (!payload) return;
    const text = formatEditedBriefAsPlainText({
      projectTitle: editedTitle,
      summary: editedSummary,
      scopeItems: editedScopeItems,
      deliverablesChecklist: editedDeliverables,
      questions: editedQuestions,
      preset: payload.preset,
      modelUsage: payload.modelUsage,
    });
    const ok = await copyTextToClipboard(text);
    showToast(
      ok ? 'Copied edited brief as plain text.' : 'Unable to copy to clipboard.',
      ok ? 'success' : 'error',
    );
  };

  const handleCopyFullJson = async () => {
    if (!payload) return;
    const ok = await copyTextToClipboard(JSON.stringify(payload, null, 2));
    showToast(
      ok ? 'Copied ReviewPayload JSON.' : 'Unable to copy JSON to clipboard.',
      ok ? 'success' : 'error',
    );
  };

  const performSaveBrief = useCallback(() => {
    if (!payload) return;
    const savedAt = new Date().toISOString();
    const snapshot: SavedBriefSnapshot = {
      id: `brief-${activeSampleId ?? 'custom'}-${preset}`,
      title: editedTitle || 'To be confirmed',
      revision: `REV 1.${replyCount}`,
      preset,
      savedAt,
      summary: editedSummary || 'To be confirmed',
      scopeCount: editedScopeItems.length,
      deliverablesCount: editedDeliverables.length,
      questionsCount: editedQuestions.length,
    };
    const nextSaved = saveBriefSnapshot(snapshot);
    setSavedBriefs(nextSaved);
    setLastSavedAt(savedAt);
    showToast(`Saved "${snapshot.title}" (${snapshot.revision}) locally.`);
  }, [
    activeSampleId,
    editedDeliverables.length,
    editedQuestions.length,
    editedScopeItems.length,
    editedSummary,
    editedTitle,
    payload,
    preset,
    replyCount,
    showToast,
  ]);

  const handleDownloadMarkdown = async () => {
    if (!payload) return;
    const md = formatEditedBriefAsMarkdown({
      projectTitle: editedTitle,
      summary: editedSummary,
      scopeItems: editedScopeItems,
      deliverablesChecklist: editedDeliverables,
      questions: editedQuestions,
      preset: payload.preset,
      modelUsage: payload.modelUsage,
    });
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    const slug = (editedTitle || 'briefready-draft')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
    link.download = `${slug || 'briefready-draft'}-rev-1-${replyCount}.md`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast(`Downloaded ${link.download}.`);
  };

  /**
   * "Try First, Sign Up to Save" gate:
   * Visitors can explore, paste, edit, and switch presets freely.
   * Auth modal is triggered only when clicking Save Brief, Re-Ingest Reply, or Share/Export.
   */
  const requireAuthFor = (action: GatedAction, onAuthorized: () => void) => {
    if (authUser) {
      onAuthorized();
      return;
    }
    setPendingAction(action);
    setAuthModalOpen(true);
  };

  const handleAuthComplete = (user: AuthUser, isNewSignup: boolean) => {
    saveAuthUser(user);
    saveDefaultPreset(user.defaultPreset);
    setAuthUser(user);
    setAuthModalOpen(false);

    // Apply chosen default preset from 1-step onboarding while preserving manual edits.
    if (isNewSignup && user.defaultPreset !== preset) {
      setPreset(user.defaultPreset);
      const sourceText = analyzedText.trim() || rawRequest.trim();
      if (sourceText) {
        void executeExtraction(sourceText, user.defaultPreset, {
          preserveEdits: true,
          auditSource: 'preset_change',
        });
      }
    }

    const resumed = pendingAction;
    setPendingAction(null);

    if (resumed === 'save_brief') {
      performSaveBrief();
    } else if (resumed === 'reingest') {
      setIsReplyDrawerOpen(true);
      showToast(
        isNewSignup
          ? `Welcome, ${user.displayName}! Default preset saved (${user.defaultPreset}).`
          : `Signed in as ${user.displayName}.`,
      );
    } else if (resumed === 'share_export') {
      setShareMenuOpen(true);
      showToast(
        isNewSignup
          ? `Welcome, ${user.displayName}! Share & export unlocked.`
          : `Signed in as ${user.displayName}.`,
      );
    } else if (resumed === 'copy_markdown') {
      void handleCopyMarkdown();
    } else if (resumed === 'copy_plain_text') {
      void handleCopyPlainText();
    } else {
      showToast(
        isNewSignup
          ? `Welcome, ${user.displayName}! Saved default preset: ${user.defaultPreset}.`
          : `Signed in as ${user.displayName}.`,
      );
    }
  };

  const handleSignOut = () => {
    clearAuthUser();
    setAuthUser(null);
    setShareMenuOpen(false);
    showToast('Signed out. Your current workspace edits remain intact.');
  };

  const handleOpenBrief = (briefId: string) => {
    const target = workspaceStore.briefs.find((b) => b.id === briefId);
    if (!target) return;
    updateStore((prev) => ({
      ...prev,
      activeOrgId: target.orgId,
      activeBriefId: target.id,
    }));
    setActiveView('workspace');
    setPreset(target.preset);
    setActiveSampleId(target.sampleId);
    setRawRequest(target.sourceText);
    setAnalyzedText(target.sourceText);
    setReplyCount(target.revisionNumber);
    setRightTab('findings');
    if (target.sourceText.trim()) {
      void executeExtraction(target.sourceText, target.preset, {
        preserveEdits: false,
        preserveRevision: true,
        auditSource: 'initial_extract',
        auditLabel: `Opened ${target.title}`,
        targetBriefId: target.id,
      });
    } else {
      setPayload(null);
      setEditedTitle(target.title);
      setEditedSummary('To be confirmed');
      setEditedScopeItems([]);
      setEditedDeliverables([]);
      setEditedQuestions([]);
      setLeftView('edit');
    }
  };

  const handleSelectOrg = (orgId: string) => {
    const org = workspaceStore.organizations.find((o) => o.id === orgId);
    if (!org) return;
    const firstBrief =
      workspaceStore.briefs.find((b) => b.orgId === orgId) ?? null;
    updateStore((prev) => ({
      ...prev,
      activeOrgId: orgId,
      activeBriefId: firstBrief?.id ?? null,
    }));
    if (activeView === 'hub') {
      showToast(`Switched to ${org.name}.`);
      return;
    }
    if (firstBrief) {
      handleOpenBrief(firstBrief.id);
      showToast(`Switched to ${org.name}.`);
    } else {
      setActiveView('hub');
      showToast(`Switched to ${org.name}. Create a brief to get started.`);
    }
  };

  const handleCreateBrief = () => {
    const newBrief: BriefRecord = {
      id: `brief-${Date.now()}`,
      orgId: activeOrg.id,
      title: 'Untitled Brief',
      revisionNumber: 0,
      preset: activeOrg.defaultPreset,
      sourceText: '',
      senderMeta: `Created in ${activeOrg.name}`,
      updatedAt: new Date().toISOString(),
      verifiedCount: 0,
      checkedCount: 0,
      missingCount: 0,
      unclearCount: 0,
      confirmedCount: 0,
      sampleId: null,
    };
    updateStore((prev) => ({
      ...prev,
      briefs: [newBrief, ...prev.briefs],
      activeBriefId: newBrief.id,
    }));
    setActiveView('workspace');
    setPreset(newBrief.preset);
    setActiveSampleId(null);
    setRawRequest('');
    setAnalyzedText('');
    setPayload(null);
    setReplyCount(0);
    setEditedTitle(newBrief.title);
    setEditedSummary('To be confirmed');
    setEditedScopeItems([]);
    setEditedDeliverables([]);
    setEditedQuestions([]);
    updateManualEdits(EMPTY_EDITS);
    setLeftView('edit');
    setRightTab('findings');
    showToast(`Created new brief in ${activeOrg.name}. Paste a client request to begin.`);
  };

  const handleCreateOrg = (newOrg: Organization) => {
    updateStore((prev) => ({
      ...prev,
      organizations: [...prev.organizations, newOrg],
      activeOrgId: newOrg.id,
      activeBriefId: null,
    }));
    setCreateOrgModalOpen(false);
    setPreset(newOrg.defaultPreset);
    setActiveView('hub');
    showToast(`Created organization "${newOrg.name}".`);
  };

  const handleSaveOrgSettings = (patch: {
    defaultPreset: RolePreset;
    customVagueTerms: CustomVagueTerm[];
    invites: OrgInvite[];
  }) => {
    updateStore((prev) => ({
      ...prev,
      organizations: prev.organizations.map((org) =>
        org.id === activeOrg.id
          ? {
              ...org,
              defaultPreset: patch.defaultPreset,
              customVagueTerms: patch.customVagueTerms,
              invites: patch.invites,
            }
          : org,
      ),
    }));
    showToast(`Saved settings for ${activeOrg.name}.`);
  };

  const handleTrySampleInOrg = () => {
    const sample =
      SAMPLE_REQUESTS.find((s) => s.defaultPreset === activeOrg.defaultPreset) ??
      SAMPLE_REQUESTS[0]!;
    const newBrief: BriefRecord = {
      id: `brief-${Date.now()}`,
      orgId: activeOrg.id,
      title:
        sample.id === 'northside'
          ? 'Northside Clinic Patient Intake Portal'
          : sample.label,
      revisionNumber: 0,
      preset: sample.defaultPreset,
      sourceText: sample.text,
      senderMeta: sample.senderMeta,
      updatedAt: new Date().toISOString(),
      verifiedCount: 0,
      checkedCount: 0,
      missingCount: 0,
      unclearCount: 0,
      confirmedCount: 0,
      sampleId: sample.id,
    };
    updateStore((prev) => ({
      ...prev,
      briefs: [newBrief, ...prev.briefs],
      activeBriefId: newBrief.id,
    }));
    setActiveView('workspace');
    setPreset(sample.defaultPreset);
    setActiveSampleId(sample.id);
    setRawRequest(sample.text);
    void executeExtraction(sample.text, sample.defaultPreset, {
      preserveEdits: false,
      auditSource: 'initial_extract',
      auditLabel: `Sample: ${sample.label}`,
      targetBriefId: newBrief.id,
      toastOnDone: `Loaded "${sample.label}" sample in ${activeOrg.name}.`,
    });
  };

  const dismissTour = () => {
    setTourOpen(false);
    try {
      window.localStorage.setItem('briefready.tourDismissed.v1', '1');
    } catch {
      // Ignore storage errors.
    }
  };

  const handleTourStepChange = (next: TourStepIndex) => {
    setTourStep(next);
    if (next === 1 && activeView === 'workspace') {
      setRightTab('questions');
    } else if (next === 0 && activeView === 'workspace') {
      setRightTab('findings');
      setLeftView('highlights');
    }
  };

  const handleMoveProjectGroup = useCallback(
    (projectId: string, nextGroup: ProjectGroup) => {
      setProjectsList((prev) => {
        const next = prev.map((proj) =>
          proj.id === projectId ? moveProjectToGroup(proj, nextGroup) : proj,
        );
        saveProjectsStore(next);
        return next;
      });
      showToast(`Moved project to ${getProjectGroupLabel(nextGroup)}.`);
    },
    [showToast],
  );

  const handleTabKeyDown = (
    e: KeyboardEvent<HTMLButtonElement>,
    current: RightTab,
  ) => {
    const idx = TAB_ORDER.indexOf(current);
    let nextTab: RightTab | null = null;
    if (e.key === 'ArrowRight') nextTab = TAB_ORDER[(idx + 1) % TAB_ORDER.length]!;
    if (e.key === 'ArrowLeft')
      nextTab = TAB_ORDER[(idx - 1 + TAB_ORDER.length) % TAB_ORDER.length]!;
    if (e.key === 'Home') nextTab = TAB_ORDER[0]!;
    if (e.key === 'End') nextTab = TAB_ORDER[TAB_ORDER.length - 1]!;
    if (nextTab) {
      e.preventDefault();
      setRightTab(nextTab);
      tabRefs.current[nextTab]?.focus();
    }
  };

  const activeSample = SAMPLE_REQUESTS.find((s) => s.id === activeSampleId);
  const customVagueFlags = payload
    ? scanCustomVagueTerms(
        analyzedText,
        activeOrg.customVagueTerms ?? [],
        payload.vagueFlags,
      )
    : [];
  const mergedVagueFlags = payload
    ? [...payload.vagueFlags, ...customVagueFlags].sort(
        (a, b) => a.startOffset - b.startOffset || a.endOffset - b.endOffset,
      )
    : [];

  const totalFindings = payload
    ? payload.confirmedItems.length +
      payload.unclearItems.length +
      payload.missingItems.length +
      mergedVagueFlags.length
    : 0;
  const handleOpenProjectInReview = (project: ProjectRecord) => {
    navigateToHome('workspace');
    if (project.linkedBriefId) {
      const existing = workspaceStore.briefs.find(
        (b) => b.id === project.linkedBriefId,
      );
      if (existing) {
        handleOpenBrief(existing.id);
        showToast(`Opened "${project.name}" in BriefReady Review.`);
        return;
      }
    }

    const seededText =
      project.summary && project.summary !== 'To be confirmed'
        ? `Project: ${project.name}\n\n${project.summary}${
            project.budget !== 'To be confirmed'
              ? `\nBudget: ${project.budget}`
              : ''
          }${
            project.deadline !== 'To be confirmed'
              ? `\nDeadline: ${project.deadline}`
              : ''
          }${
            project.techStack.length > 0
              ? `\nStack: ${project.techStack.join(', ')}`
              : ''
          }${
            project.contentOwner !== 'To be confirmed'
              ? `\nContent owner: ${project.contentOwner}`
              : ''
          }`
        : '';

    const newBrief: BriefRecord = {
      id: `brief-proj-${project.id}`,
      orgId: activeOrg.id,
      title: project.name,
      revisionNumber: 0,
      preset: project.preset,
      sourceText: seededText,
      senderMeta: `From ${project.client}`,
      updatedAt: new Date().toISOString(),
      verifiedCount: 0,
      checkedCount: 0,
      missingCount: 0,
      unclearCount: 0,
      confirmedCount: 0,
      sampleId: null,
    };

    updateStore((prev) => ({
      ...prev,
      briefs: [
        newBrief,
        ...prev.briefs.filter((b) => b.id !== newBrief.id),
      ],
      activeBriefId: newBrief.id,
    }));
    setPreset(newBrief.preset);
    setActiveSampleId(null);
    setRawRequest(seededText);
    setAnalyzedText(seededText);
    setRightTab('findings');

    if (seededText.trim()) {
      void executeExtraction(seededText, newBrief.preset, {
        preserveEdits: false,
        auditSource: 'initial_extract',
        auditLabel: `Opened ${project.name}`,
        targetBriefId: newBrief.id,
        toastOnDone: `Opened "${project.name}" in BriefReady Review.`,
      });
    } else {
      setPayload(null);
      setEditedTitle(project.name);
      setEditedSummary('To be confirmed');
      setEditedScopeItems([]);
      setEditedDeliverables([]);
      setEditedQuestions([]);
      setLeftView('edit');
      showToast(`Opened "${project.name}" — paste a client request to start review.`);
    }
  };

  const handleGateAuthenticated = (user: AuthUser, targetOrgId?: string) => {
    saveAuthUser(user);
    saveDefaultPreset(user.defaultPreset);
    setAuthUser(user);
    if (
      targetOrgId &&
      workspaceStore.organizations.some((o) => o.id === targetOrgId)
    ) {
      const targetBrief =
        workspaceStore.briefs.find((b) => b.orgId === targetOrgId) ?? null;
      updateStore((prev) => ({
        ...prev,
        activeOrgId: targetOrgId,
        activeBriefId: targetBrief?.id ?? prev.activeBriefId,
      }));
      if (targetBrief) {
        handleOpenBrief(targetBrief.id);
      }
    }

    const oauthProviderLabel =
      user.provider === 'google'
        ? 'Google'
        : user.provider === 'meta'
          ? 'Meta'
          : user.provider === 'microsoft'
            ? 'Microsoft'
            : null;

    // Step 1 redirect for newly signed-in users whose profile is incomplete.
    if (!onboardingStore.profile.isComplete && !onboardingStore.profile.skipped) {
      navigateToPath('/onboarding/profile', { kind: 'onboarding_profile' });
      showToast(
        oauthProviderLabel
          ? `Simulated ${oauthProviderLabel} OAuth sign-in successful — complete your profile setup.`
          : `Welcome, ${user.displayName}! Complete your quick profile setup.`,
      );
      return;
    }

    showToast(
      oauthProviderLabel
        ? `Simulated ${oauthProviderLabel} OAuth sign-in successful as ${user.displayName}.`
        : `Signed in as ${user.displayName}${user.orgName ? ` (${user.orgName})` : ''}.`,
    );
  };

  const handleSaveProfileStep1 = (
    nextProfile: UserProfile,
    detectedStacks: string[],
  ) => {
    updateOnboarding((prev) => ({
      profile: nextProfile,
      selectedTechStacks:
        detectedStacks.length > 0 ? detectedStacks : prev.selectedTechStacks,
    }));
    navigateToPath('/onboarding/tech-stack', { kind: 'onboarding_tech_stack' });
    showToast('Profile saved. Now pick the tech stacks you want to work with.');
  };

  const handleSkipProfileStep1 = () => {
    updateOnboarding((prev) => ({
      ...prev,
      profile: { ...prev.profile, skipped: true },
    }));
    navigateToPath('/onboarding/tech-stack', { kind: 'onboarding_tech_stack' });
  };

  const handleSaveTechStackStep2 = (selectedStacks: string[]) => {
    updateOnboarding((prev) => ({
      ...prev,
      selectedTechStacks: selectedStacks,
    }));
    navigateToPath('/projects', { kind: 'projects_feed' });
    showToast(
      selectedStacks.length > 0
        ? `Showing projects matching ${selectedStacks.join(', ')}.`
        : 'Showing all projects across every tech stack.',
    );
  };

  const handleSendChatToReingest = async (
    targetProject: ProjectRecord | null,
    msg: ChatMessage,
  ) => {
    setChatDrawerOpen(false);
    if (routeProjectId !== null && targetProject) {
      navigateToHome('workspace');
      if (targetProject.linkedBriefId) {
        handleOpenBrief(targetProject.linkedBriefId);
      }
    }
    if (!payload) {
      showToast(
        'Open a brief first before sending a client message to Re-Ingest.',
        'error',
      );
      return;
    }
    await handleMergeClientReply(msg.body);
  };

  const activeDetailsProject = getProjectById(routeProjectId, projectsList);
  const activeWorkspaceProject =
    projectsList.find((p) => p.linkedBriefId === activeBrief?.id) ??
    projectsList[0]!;
  const activeChatProject = activeDetailsProject ?? activeWorkspaceProject;
  const activeChatMessages = getMessagesForProject(
    chatStore,
    activeChatProject.id,
  );
  const currentOrgRole: 'Owner' | 'Reviewer' | 'Viewer' = authUser
    ? authUser.orgRoleLabel ??
      (authUser.role === 'agency_pm' || authUser.role === 'founder'
        ? 'Owner'
        : 'Reviewer')
    : 'Owner';
  const currentSenderName = authUser ? authUser.displayName : 'Guest';
  const manualEditCount = countManualEdits(manualEdits);

  // Full-screen Login / Sign-Up gate renders BEFORE sidebar, header, or workspace mounts.
  if (!authUser) {
    return (
      <>
        <AuthGate onAuthenticated={handleGateAuthenticated} />
        {/* Quick-Open Project Findings Assistant Slide-Over Drawer */}
      {botDrawerOpen && (
        <div
          className="no-print fixed inset-0 z-40 flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-label="Project Findings Assistant drawer"
        >
          <button
            type="button"
            aria-label="Close Ask Brief Bot drawer"
            onClick={() => setBotDrawerOpen(false)}
            className="fixed inset-0 bg-[#1b1b18]/35 backdrop-blur-[1px]"
          />
          <div className="relative z-10 flex h-full w-full max-w-lg flex-col border-l border-border-stone bg-surface shadow-2xl">
            <div className="flex items-center justify-between border-b border-border-stone px-4 py-3">
              <div className="flex items-center gap-2">
                <Bot className="h-4 w-4 text-[#2F4858]" aria-hidden="true" />
                <h2 className="text-sm font-semibold text-ink">
                  Ask Brief Bot · {activeChatProject.name}
                </h2>
              </div>
              <button
                type="button"
                aria-label="Close Brief Bot"
                onClick={() => setBotDrawerOpen(false)}
                className="rounded-md p-1.5 text-ink-muted hover:bg-well hover:text-ink"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <div className="min-h-0 flex-1 p-3">
              <ProjectBotPanel
                compact
                project={activeChatProject}
                reviewPayload={payload}
                history={botHistoryStore[activeChatProject.id] ?? []}
                onUpdateHistory={(next) =>
                  handleUpdateBotHistory(activeChatProject.id, next)
                }
              />
            </div>
          </div>
        </div>
      )}

      <Toast toast={toast} onDismiss={() => setToast(null)} />
      </>
    );
  }

  return (
    <div className="flex min-h-screen bg-paper text-ink">
      <a
        href="#main-workspace"
        className="sr-only-focusable fixed top-2 left-2 z-50 rounded-md bg-brand px-3 py-2 text-xs font-semibold text-white"
      >
        Skip to audit workspace
      </a>

      <Sidebar
        collapsed={sidebarCollapsed}
        onToggleCollapse={toggleSidebarCollapse}
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
        user={authUser}
        userProfile={onboardingStore.profile}
        activeOrg={activeOrg}
        projects={projectsList}
        activeProjectId={routeProjectId}
        activeRoute={
          appRoute.kind === 'project_details'
            ? 'project_details'
            : appRoute.kind === 'projects_feed'
              ? 'projects_feed'
              : appRoute.kind === 'onboarding_profile'
                ? 'onboarding_profile'
                : appRoute.kind === 'onboarding_tech_stack'
                  ? 'onboarding_tech_stack'
                  : activeView === 'hub'
                    ? 'hub'
                    : 'workspace'
        }
        onSelectProject={navigateToProject}
        onGoWorkspace={() => navigateToHome('workspace')}
        onGoHub={() => navigateToHome('hub')}
        onGoProjectsFeed={() =>
          navigateToPath('/projects', { kind: 'projects_feed' })
        }
        onEditProfile={() =>
          navigateToPath('/onboarding/profile', { kind: 'onboarding_profile' })
        }
        onOpenSettings={() => {
          setSettingsTab('general');
          setSettingsOpen(true);
        }}
        onSignIn={() => {
          setPendingAction(null);
          setAuthModalOpen(true);
        }}
        onSignOut={handleSignOut}
      />

      <div className="flex min-w-0 flex-1 flex-col">
      {/* Top Two-Tier Editorial Header */}
      <header className="no-print sticky top-0 z-20 bg-surface">
        {/* Row 1: Mobile Menu / Interactive Breadcrumb Switchers / Preset Switcher / Re-Ingest Reply */}
        <div className="border-b border-border-stone">
          <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
            <div className="flex min-w-0 items-center gap-2">
              <button
                type="button"
                onClick={() => setMobileSidebarOpen(true)}
                aria-label="Open navigation sidebar"
                aria-expanded={mobileSidebarOpen}
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-border-stone bg-well text-ink hover:border-brand hover:text-brand lg:hidden"
              >
                <PanelLeft className="h-4 w-4" aria-hidden="true" />
              </button>

              <BreadcrumbSwitchers
                organizations={workspaceStore.organizations}
                activeOrg={activeOrg}
                orgBriefs={orgBriefs}
                activeBrief={activeBrief}
                activeView={routeProjectId !== null ? 'hub' : activeView}
                onOpenHub={() => navigateToHome('hub')}
                onSelectOrg={(orgId) => {
                  if (routeProjectId !== null) navigateToHome('workspace');
                  handleSelectOrg(orgId);
                }}
                onOpenCreateOrg={() => setCreateOrgModalOpen(true)}
                onSelectBrief={(briefId) => {
                  navigateToHome('workspace');
                  handleOpenBrief(briefId);
                }}
                onCreateBrief={() => {
                  navigateToHome('workspace');
                  handleCreateBrief();
                }}
                onOpenAudit={() => {
                  navigateToHome('workspace');
                  setRightTab('audit');
                }}
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {activeView === 'workspace' && (
                <>
                  {/* Preset Segmented Pill Bar */}
                  <div
                    className="hidden items-center gap-0.5 rounded-lg border border-border-stone bg-well p-1 xl:inline-flex"
                    role="group"
                    aria-label="Role preset template"
                  >
                    <span className="px-2 font-mono text-[11px] font-medium text-ink-subtle">
                      Preset:
                    </span>
                    {ROLE_PRESET_LIST.map((item) => {
                      const active = preset === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => handlePresetChange(item.id)}
                          title={item.description}
                          className={`rounded-md px-2 py-1 font-mono text-[11px] font-medium transition-colors ${
                            active
                              ? 'border border-border-strong bg-surface font-semibold text-ink shadow-xs'
                              : 'border border-transparent text-ink-muted hover:text-ink'
                          }`}
                        >
                          {item.id}
                        </button>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    onClick={() => setBotDrawerOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#c4d0da] bg-[#eef2f5] px-2.5 py-2 text-xs font-semibold text-[#2F4858] hover:border-[#2F4858] hover:bg-[#2F4858] hover:text-white"
                    title="Open Project Findings Assistant (document-only)"
                  >
                    <Bot className="h-3.5 w-3.5" aria-hidden="true" />
                    <span className="hidden lg:inline">Ask Brief Bot</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setChatDrawerOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-border-strong bg-surface px-2.5 py-2 text-xs font-semibold text-ink hover:bg-well"
                    title="Open project chat drawer"
                  >
                    <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                    <span className="hidden md:inline">Chat</span>
                    <span className="rounded bg-well px-1.5 py-0 font-mono text-[10px] font-semibold text-ink-muted">
                      {activeChatMessages.length}
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={!payload}
                    onClick={() =>
                      requireAuthFor('save_brief', performSaveBrief)
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg border border-border-strong bg-surface px-2.5 py-2 text-xs font-semibold text-ink hover:bg-well disabled:opacity-45"
                  >
                    <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
                    <span className="hidden md:inline">Save</span>
                  </button>

                  <ShareExportMenu
                    open={shareMenuOpen}
                    onToggle={() =>
                      requireAuthFor('share_export', () =>
                        setShareMenuOpen((o) => !o),
                      )
                    }
                    onClose={() => setShareMenuOpen(false)}
                    onCopyMarkdown={() => void handleCopyMarkdown()}
                    onCopyPlainText={() => void handleCopyPlainText()}
                    onDownloadMarkdown={() => void handleDownloadMarkdown()}
                    onCopyJson={() => void handleCopyFullJson()}
                  />

                  <button
                    type="button"
                    disabled={!payload}
                    onClick={() =>
                      requireAuthFor('reingest', () =>
                        setIsReplyDrawerOpen(true),
                      )
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    <MailPlus className="h-3.5 w-3.5" aria-hidden="true" />
                    Re-Ingest Reply
                  </button>
                </>
              )}

              <NotificationsBell
                state={notificationsState}
                onSelectNotification={(item) => {
                  setNotificationsState((prev) => {
                    const next = markNotificationRead(prev, item.id);
                    saveNotificationsState(next);
                    return next;
                  });
                  if (item.target.type === 'project_details') {
                    setDetailsTabRequest({
                      tab: item.target.tab,
                      nonce: Date.now(),
                    });
                    navigateToProject(item.target.projectId);
                  } else {
                    if (item.target.briefId) {
                      handleOpenBrief(item.target.briefId);
                    }
                    navigateToHome('workspace');
                    setRightTab(item.target.rightTab);
                  }
                }}
                onMarkAllRead={handleMarkAllNotificationsRead}
              />

              <UserAvatarMenu
                user={authUser}
                organizations={workspaceStore.organizations}
                activeOrg={activeOrg}
                onSelectOrg={handleSelectOrg}
                onOpenCreateOrg={() => setCreateOrgModalOpen(true)}
                onOpenSettings={() => {
                  setSettingsTab('general');
                  setSettingsOpen(true);
                }}
                onReplayTour={() => {
                  setActiveView('workspace');
                  setRightTab('findings');
                  setLeftView('highlights');
                  setTourStep(0);
                  setTourOpen(true);
                }}
                onSignIn={() => {
                  setPendingAction(null);
                  setAuthModalOpen(true);
                }}
                onSignOut={handleSignOut}
              />
            </div>
          </div>
        </div>

        {/* Row 2: Honest Grounding & Audit Sub-Strip */}
        <div className="border-b border-border-stone bg-[#faf9f5]">
          <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-2 px-4 py-1.5 text-[11.5px] sm:px-6">
            <div className="flex flex-wrap items-center gap-1.5 text-ink-muted">
              <span
                data-testid="api-mode-pill"
                title={
                  offlineReason ??
                  'Connected to Express API with deterministic rule-based backup'
                }
                className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[10.5px] font-semibold ${
                  executionMode === 'LIVE_API'
                    ? 'border-confirmed-border bg-confirmed-bg text-confirmed'
                    : 'border-unclear-border bg-unclear-bg text-unclear'
                }`}
              >
                {executionMode === 'LIVE_API' ? (
                  <span
                    className="inline-block h-1.5 w-1.5 rounded-full bg-[#2f6b26]"
                    aria-hidden="true"
                  />
                ) : (
                  <WifiOff className="h-3 w-3" aria-hidden="true" />
                )}
                {executionMode}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {transport === 'api' && executionMode === 'LIVE_API'
                  ? 'Express API · Deterministic extraction'
                  : 'Rule-assisted deterministic extraction'}
              </span>
              <span aria-hidden="true">·</span>
              <span>Every claim is quote-anchored</span>
              <span aria-hidden="true">·</span>
              <span>
                Unsettled specs default to{' '}
                <strong className="font-semibold text-ink">
                  To be confirmed
                </strong>
              </span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 text-ink">
                <Lock className="h-3 w-3 text-confirmed" aria-hidden="true" />
                Client messages stay scoped to your selected workspace
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[11px] text-ink-muted">
              <button
                type="button"
                role="switch"
                aria-checked={simulateApiOff}
                data-testid="simulate-api-off-toggle"
                onClick={handleToggleSimulateApiOff}
                title="Toggle offline demo mode to force deterministic rule-based execution"
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-sans text-[11px] font-semibold transition-colors ${
                  simulateApiOff
                    ? 'border-unclear bg-unclear text-white'
                    : 'border-border-strong bg-surface text-ink-muted hover:border-unclear hover:text-unclear'
                }`}
              >
                <WifiOff className="h-3 w-3" aria-hidden="true" />
                Simulate API Off: {simulateApiOff ? 'ON' : 'OFF'}
              </button>
              <span>mode: {preset}</span>
              <button
                type="button"
                onClick={() => setRightTab('audit')}
                className="hover:text-brand hover:underline"
              >
                audit_entries: {auditLog.length}
              </button>
              {lastSavedAt && (
                <span className="text-confirmed">
                  saved ({savedBriefs.length})
                </span>
              )}
              {payload && (
                <span className="inline-flex items-center gap-1 text-confirmed">
                  <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                  {payload.verification.validCount}/
                  {payload.verification.checkedCount} verified
                </span>
              )}
              {!authUser && (
                <button
                  type="button"
                  onClick={() => {
                    setPendingAction(null);
                    setAuthModalOpen(true);
                  }}
                  className="font-sans font-semibold text-brand hover:underline"
                >
                  Sign in
                </button>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Main Content: Onboarding Steps, Filtered Projects Feed, Project Details, Empty Org, Hub, OR Audit Workspace */}
      {appRoute.kind === 'onboarding_profile' ? (
        <main id="main-workspace" className="flex-1">
          <OnboardingProfilePage
            profile={onboardingStore.profile}
            availableStacks={collectUniqueTechStacks(projectsList)}
            onSaveAndContinue={handleSaveProfileStep1}
            onSkip={handleSkipProfileStep1}
          />
        </main>
      ) : appRoute.kind === 'onboarding_tech_stack' ? (
        <main id="main-workspace" className="flex-1">
          <OnboardingTechStackPage
            projects={projectsList}
            initialSelected={onboardingStore.selectedTechStacks}
            onBack={() =>
              navigateToPath('/onboarding/profile', {
                kind: 'onboarding_profile',
              })
            }
            onContinue={handleSaveTechStackStep2}
          />
        </main>
      ) : appRoute.kind === 'projects_feed' ? (
        <main id="main-workspace" className="flex-1">
          <ProjectsFeedPage
            projects={projectsList}
            selectedStacks={onboardingStore.selectedTechStacks}
            onChangeSelectedStacks={(next) =>
              updateOnboarding((prev) => ({
                ...prev,
                selectedTechStacks: next,
              }))
            }
            onOpenProject={navigateToProject}
            onEditOnboarding={() =>
              navigateToPath('/onboarding/profile', {
                kind: 'onboarding_profile',
              })
            }
          />
        </main>
      ) : routeProjectId !== null ? (
        <main id="main-workspace" className="flex-1">
          <ProjectDetailsPage
            project={activeDetailsProject}
            reviewPayload={payload}
            chatMessages={activeChatMessages}
            botHistory={botHistoryStore[activeChatProject.id] ?? []}
            senderName={currentSenderName}
            senderRole={currentOrgRole}
            requestedTab={detailsTabRequest?.tab ?? null}
            requestedTabNonce={detailsTabRequest?.nonce}
            onSendMessage={handleSendChatMessage}
            onUpdateBotHistory={handleUpdateBotHistory}
            onSendToReingest={(proj, msg) =>
              void handleSendChatToReingest(proj, msg)
            }
            onBackToWorkspace={() => navigateToHome('workspace')}
            onOpenInReview={handleOpenProjectInReview}
            onUpdateAgreement={handleUpdateProjectAgreement}
            onMoveGroup={handleMoveProjectGroup}
            onNotify={showToast}
          />
        </main>
      ) : orgBriefs.length === 0 ? (
        <main id="main-workspace">
          <EmptyOrgState
            activeOrg={activeOrg}
            onPasteRequest={handleCreateBrief}
            onTrySample={handleTrySampleInOrg}
            onInviteTeammate={() => {
              setSettingsTab('team');
              setSettingsOpen(true);
            }}
          />
        </main>
      ) : activeView === 'hub' ? (
        <main id="main-workspace">
          <WorkspaceHub
            organizations={workspaceStore.organizations}
            activeOrg={activeOrg}
            orgBriefs={orgBriefs}
            onSelectOrg={handleSelectOrg}
            onOpenBrief={handleOpenBrief}
            onCreateBrief={handleCreateBrief}
            onOpenCreateOrg={() => setCreateOrgModalOpen(true)}
          />
        </main>
      ) : (
      <main
        id="main-workspace"
        className="mx-auto max-w-[1440px] px-4 py-5 sm:px-6"
      >
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left Column: Original Client Request Card */}
          <section
            aria-labelledby="source-pane-heading"
            className="flex flex-col rounded-xl border border-border-stone bg-surface p-5 shadow-[0_1px_2px_rgba(27,27,24,0.03)] lg:col-span-5"
          >
            {/* Card Header */}
            <div className="flex flex-wrap items-start justify-between gap-2 border-b border-border-stone pb-3">
              <div className="space-y-0.5">
                <h2
                  id="source-pane-heading"
                  className="text-[14px] font-semibold text-ink"
                >
                  Original Client Request
                  {replyCount > 0 && (
                    <span className="ml-1.5 font-mono text-[11px] font-medium text-confirmed">
                      +{replyCount} {replyCount === 1 ? 'reply' : 'replies'}
                    </span>
                  )}
                </h2>
                <p className="font-mono text-[11px] text-ink-subtle">
                  {activeSample
                    ? activeSample.senderMeta
                    : 'Custom pasted client request'}
                </p>
              </div>

              {/* Clickable Legend Pills */}
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setRightTab('findings');
                    setFindingsFilter(
                      findingsFilter === 'Confirmed' ? 'all' : 'Confirmed',
                    );
                  }}
                  aria-pressed={
                    rightTab === 'findings' && findingsFilter === 'Confirmed'
                  }
                  className="rounded border border-confirmed-border/70 bg-confirmed-bg px-2 py-0.5 text-[11px] font-semibold text-confirmed hover:border-confirmed"
                >
                  Confirmed
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRightTab('findings');
                    setFindingsFilter(
                      findingsFilter === 'Unclear' ? 'all' : 'Unclear',
                    );
                  }}
                  aria-pressed={
                    rightTab === 'findings' && findingsFilter === 'Unclear'
                  }
                  className="rounded border border-unclear-border/70 bg-unclear-bg px-2 py-0.5 text-[11px] font-semibold text-unclear hover:border-unclear"
                >
                  Unclear
                </button>
              </div>
            </div>

            {/* Subtle Sample & Edit Controls */}
            <div className="my-3 flex flex-wrap items-center justify-between gap-2">
              <div
                className="flex flex-wrap items-center gap-1"
                role="group"
                aria-label="Sample client requests"
              >
                {SAMPLE_REQUESTS.map((sample) => {
                  const active = activeSampleId === sample.id;
                  return (
                    <button
                      key={sample.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => handleLoadSample(sample)}
                      title={sample.description}
                      className={`rounded-md border px-2 py-0.5 text-[11px] font-medium transition-colors ${
                        active
                          ? 'border-brand bg-brand-soft font-semibold text-brand'
                          : 'border-border-stone bg-well text-ink-muted hover:border-border-strong hover:text-ink'
                      }`}
                    >
                      {sample.label}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-1.5">
                <div
                  className="inline-flex rounded-md border border-border-stone bg-well p-0.5"
                  role="group"
                  aria-label="Source view mode"
                >
                  <button
                    type="button"
                    aria-pressed={leftView === 'highlights'}
                    onClick={() => setLeftView('highlights')}
                    className={`rounded px-2 py-0.5 text-[11px] font-medium ${
                      leftView === 'highlights'
                        ? 'bg-surface text-ink shadow-xs'
                        : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    Highlights
                  </button>
                  <button
                    type="button"
                    aria-pressed={leftView === 'edit'}
                    onClick={() => setLeftView('edit')}
                    className={`rounded px-2 py-0.5 text-[11px] font-medium ${
                      leftView === 'edit'
                        ? 'bg-surface text-ink shadow-xs'
                        : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    Edit
                  </button>
                </div>
                <button
                  type="button"
                  onClick={handleClear}
                  aria-label="Clear pasted request"
                  title="Clear text"
                  className="rounded-md p-1 text-ink-subtle hover:bg-well hover:text-ink"
                >
                  <Eraser className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>

            {leftView === 'edit' ? (
              <div className="flex flex-1 flex-col gap-2.5">
                <label htmlFor="raw-request-textarea" className="sr-only">
                  Edit or paste original client request
                </label>
                <textarea
                  id="raw-request-textarea"
                  value={rawRequest}
                  onChange={(e) => {
                    setActiveSampleId(null);
                    setRawRequest(e.target.value);
                  }}
                  placeholder="Paste a messy client email, Slack thread, or project spec here..."
                  className="min-h-[400px] flex-1 resize-y rounded-lg border border-border-strong bg-well/45 p-3.5 text-[14px] leading-7 text-ink placeholder:text-ink-subtle focus:border-brand focus:bg-surface focus:outline-none"
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[11px] text-ink-muted">
                    <Lock className="h-3 w-3 text-confirmed" aria-hidden="true" />
                    Client messages stay scoped to {activeOrg.name}
                    <span className="font-mono text-ink-subtle">
                      · {rawRequest.length} chars
                    </span>
                  </span>
                  <button
                    type="button"
                    disabled={!rawRequest.trim() || isExtracting}
                    onClick={() =>
                      void executeExtraction(rawRequest, preset, {
                        preserveEdits: false,
                        auditSource: 'initial_extract',
                        auditLabel: 'Re-extracted text',
                        toastOnDone: 'Extracted findings from updated text.',
                      })
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-brand-hover disabled:opacity-45"
                  >
                    <Play className="h-3 w-3 fill-current" aria-hidden="true" />
                    {isExtracting ? 'Extracting...' : 'Run Extraction'}
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                {isDirty && (
                  <div
                    role="status"
                    aria-live="polite"
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-unclear-border bg-unclear-bg px-3 py-2 text-xs text-unclear"
                  >
                    <span>Highlights reflect the previously extracted text.</span>
                    <button
                      type="button"
                      onClick={() =>
                        void executeExtraction(rawRequest, preset, {
                          preserveEdits: false,
                          auditSource: 'initial_extract',
                          auditLabel: 'Re-extracted text',
                          toastOnDone: 'Highlights refreshed.',
                        })
                      }
                      className="rounded border border-unclear-border bg-surface px-2 py-0.5 font-semibold text-unclear hover:bg-white"
                    >
                      Re-extract
                    </button>
                  </div>
                )}
                <SourceHighlighter
                  rawText={analyzedText}
                  vagueFlags={mergedVagueFlags}
                  confirmedItems={payload?.confirmedItems ?? []}
                  unclearItems={payload?.unclearItems ?? []}
                  missingItems={payload?.missingItems ?? []}
                  selection={selection}
                  onSelectFlag={handleSelectFlag}
                  onSelectItem={handleSelectItem}
                />
              </div>
            )}
          </section>

          {/* Right Column: Tabs + Finding Cards / Draft Brief / Questions / Audit */}
          <section
            aria-labelledby="workspace-pane-heading"
            className="flex flex-col rounded-xl border border-border-stone bg-surface shadow-[0_1px_2px_rgba(27,27,24,0.03)] lg:col-span-7"
          >
            <h2 id="workspace-pane-heading" className="sr-only">
              Structured Audit Findings and Editable Brief
            </h2>

            {/* Underline Tab Bar sitting cleanly at the top of the right pane */}
            <div
              role="tablist"
              aria-label="Audit workspace sections"
              className="flex items-center gap-5 overflow-x-auto border-b border-border-stone px-5 pt-3"
            >
              {(
                [
                  {
                    id: 'findings',
                    label: 'Findings',
                    count: totalFindings,
                    badgeTone: 'neutral' as const,
                  },
                  {
                    id: 'brief',
                    label:
                      manualEditCount > 0
                        ? `Draft Brief & Checklist · ${manualEditCount}`
                        : 'Draft Brief & Checklist',
                    count: null,
                    badgeTone: 'neutral' as const,
                  },
                  {
                    id: 'questions',
                    label: 'Client Questions',
                    count: editedQuestions.length,
                    badgeTone: 'peach' as const,
                  },
                  {
                    id: 'audit',
                    label: 'Audit',
                    count: auditLog.length,
                    badgeTone: 'neutral' as const,
                  },
                ] as const
              ).map((tab) => {
                const active = rightTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    ref={(el) => {
                      tabRefs.current[tab.id] = el;
                    }}
                    role="tab"
                    id={`tab-${tab.id}`}
                    aria-selected={active}
                    aria-controls={`panel-${tab.id}`}
                    tabIndex={active ? 0 : -1}
                    type="button"
                    onClick={() => setRightTab(tab.id)}
                    onKeyDown={(e) => handleTabKeyDown(e, tab.id)}
                    className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap border-b-2 pb-3 text-[13px] font-semibold transition-colors ${
                      active
                        ? 'border-brand text-ink'
                        : 'border-transparent text-ink-muted hover:text-ink'
                    }`}
                  >
                    <span>{tab.label}</span>
                    {tab.count !== null && (
                      <span
                        className={`rounded px-1.5 py-0.5 font-mono text-[10.5px] font-semibold ${
                          tab.badgeTone === 'peach'
                            ? 'bg-unclear-bg text-unclear'
                            : 'bg-well text-ink-muted'
                        }`}
                      >
                        {tab.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Active Tab Body */}
            <div className="max-h-[700px] flex-1 overflow-auto p-5">
              {!payload ? (
                <div className="flex h-48 items-center justify-center text-sm text-ink-subtle">
                  Analyzing client request…
                </div>
              ) : (
                <>
                  <div
                    role="tabpanel"
                    id="panel-findings"
                    aria-labelledby="tab-findings"
                    hidden={rightTab !== 'findings'}
                  >
                    {rightTab === 'findings' && (() => {
                      const criticFindings = runDeterministicAdversarialCritic({
                        rawRequest: analyzedText,
                        payload,
                        industryPreset: null,
                      });
                      const criticReport: AdversarialCheckReport = {
                        mode: 'deterministic_rule_fallback',
                        provider: 'briefready-critic-local',
                        passedWithoutDisagreements: criticFindings.length === 0,
                        disagreementCount: criticFindings.filter(
                          (f) => f.kind === 'pass1_disagreement',
                        ).length,
                        missedConstraintCount: criticFindings.filter(
                          (f) => f.kind === 'missed_constraint',
                        ).length,
                        hiddenAssumptionCount: criticFindings.filter(
                          (f) => f.kind === 'hidden_assumption',
                        ).length,
                        findings: criticFindings,
                      };
                      const handleHighlightFinding = (
                        finding: AdversarialFinding,
                      ) => {
                        if (
                          finding.startOffset === null ||
                          finding.endOffset === null
                        ) {
                          return;
                        }
                        selectionNonceRef.current += 1;
                        setLeftView('highlights');
                        setSelection({
                          kind: 'extracted_item',
                          key: finding.relatedItemId ?? finding.id,
                          startOffset: finding.startOffset,
                          endOffset: finding.endOffset,
                          status: 'Unclear',
                          label: finding.title,
                          nonce: selectionNonceRef.current,
                        });
                      };
                      return (
                        <div className="space-y-4">
                          <ReviewFindingsPanel
                            rawText={analyzedText}
                            confirmedItems={payload.confirmedItems}
                            unclearItems={payload.unclearItems}
                            missingItems={payload.missingItems}
                            vagueFlags={mergedVagueFlags}
                            rejectedClaims={payload.rejectedClaims}
                            hallucinationsCaught={payload.hallucinationsCaught}
                            selectedKey={selection?.key ?? null}
                            statusFilter={findingsFilter}
                            onStatusFilterChange={setFindingsFilter}
                            onSelectItem={handleSelectItem}
                            onSelectFlag={handleSelectFlag}
                            onAskClient={() => setRightTab('questions')}
                          />
                          <DisagreementsPanel
                            report={criticReport}
                            onHighlightEvidence={handleHighlightFinding}
                          />
                        </div>
                      );
                    })()}
                  </div>

                  <div
                    role="tabpanel"
                    id="panel-brief"
                    aria-labelledby="tab-brief"
                    hidden={rightTab !== 'brief'}
                  >
                    {rightTab === 'brief' && (
                      <EditableBriefPanel
                        projectTitle={editedTitle}
                        summary={editedSummary}
                        scopeItems={editedScopeItems}
                        deliverablesChecklist={editedDeliverables}
                        onChangeTitle={(v) => {
                          markManualEdit('title');
                          setEditedTitle(v);
                        }}
                        onChangeSummary={(v) => {
                          markManualEdit('summary');
                          setEditedSummary(v);
                        }}
                        onChangeScopeItems={(items) => {
                          markManualEdit('scopeEdited');
                          setEditedScopeItems(items);
                        }}
                        onChangeDeliverables={(items) => {
                          markManualEdit('deliverablesEdited');
                          setEditedDeliverables(items);
                        }}
                        onCopyMarkdown={() =>
                          requireAuthFor('copy_markdown', () => {
                            void handleCopyMarkdown();
                          })
                        }
                        onDownloadMarkdown={() => void handleDownloadMarkdown()}
                        onCopyPlainText={() =>
                          requireAuthFor('copy_plain_text', () => {
                            void handleCopyPlainText();
                          })
                        }
                      />
                    )}
                  </div>

                  <div
                    role="tabpanel"
                    id="panel-questions"
                    aria-labelledby="tab-questions"
                    hidden={rightTab !== 'questions'}
                  >
                    {rightTab === 'questions' && (
                      <EditableQuestionsPanel
                        questions={editedQuestions}
                        missingDecisions={payload.missingDecisions}
                        onChangeQuestions={(next) => {
                          markManualEdit('questionsEdited');
                          setEditedQuestions(next);
                        }}
                        onCopyMarkdown={() =>
                          requireAuthFor('copy_markdown', () => {
                            void handleCopyMarkdown();
                          })
                        }
                        onDownloadMarkdown={() => void handleDownloadMarkdown()}
                        onCopyPlainText={() =>
                          requireAuthFor('copy_plain_text', () => {
                            void handleCopyPlainText();
                          })
                        }
                      />
                    )}
                  </div>

                  <div
                    role="tabpanel"
                    id="panel-audit"
                    aria-labelledby="tab-audit"
                    hidden={rightTab !== 'audit'}
                  >
                    {rightTab === 'audit' && (
                      <AuditLogPanel
                        entries={auditLog}
                        payload={payload}
                        onCopyJson={() => void handleCopyFullJson()}
                      />
                    )}
                  </div>
                </>
              )}
            </div>
          </section>
        </div>
      </main>
      )}

      <WorkspaceSettingsModal
        open={settingsOpen}
        initialTab={settingsTab}
        organization={activeOrg}
        onClose={() => setSettingsOpen(false)}
        onSave={handleSaveOrgSettings}
      />

      <CreateOrgModal
        open={createOrgModalOpen}
        onClose={() => setCreateOrgModalOpen(false)}
        onCreate={handleCreateOrg}
      />

      <FirstBriefTour
        open={appRoute.kind === 'workspace' && tourOpen && activeView === 'workspace' && orgBriefs.length > 0 && !authModalOpen && !createOrgModalOpen && !settingsOpen && !isReplyDrawerOpen}
        step={tourStep}
        onStepChange={handleTourStepChange}
        onSkip={dismissTour}
        onFinish={() => {
          dismissTour();
          showToast('Tour complete — replay anytime from the avatar menu.');
        }}
      />

      <AuthModal
        open={authModalOpen}
        gatedAction={pendingAction}
        activePreset={preset}
        previewTitle={editedTitle}
        previewUnclearQuote={
          payload?.vagueFlags.length
            ? payload.vagueFlags.slice(0, 2).map((f) => f.quote).join(' ')
            : 'clean modern look'
        }
        onClose={() => {
          setAuthModalOpen(false);
          setPendingAction(null);
        }}
        onComplete={handleAuthComplete}
      />

      <ClientReplyDrawer
        open={isReplyDrawerOpen}
        replyNumber={replyCount + 1}
        preservedEditsCount={manualEditCount}
        isMerging={isMergingReply}
        onClose={() => setIsReplyDrawerOpen(false)}
        onSubmit={(text) => void handleMergeClientReply(text)}
      />

      {/* Quick-Open Workspace Chat Slide-Over Drawer */}
      {chatDrawerOpen && (
        <div
          className="no-print fixed inset-0 z-40 flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-label="Project chat drawer"
        >
          <button
            type="button"
            aria-label="Close chat drawer"
            onClick={() => setChatDrawerOpen(false)}
            className="fixed inset-0 bg-[#1b1b18]/35 backdrop-blur-[1px]"
          />
          <div className="relative z-10 flex h-full w-full max-w-lg flex-col border-l border-border-stone bg-surface shadow-2xl">
            <div className="flex items-center justify-between border-b border-border-stone px-4 py-3">
              <div className="flex items-center gap-2">
                <MessageSquare
                  className="h-4 w-4 text-brand"
                  aria-hidden="true"
                />
                <h2 className="text-sm font-semibold text-ink">
                  Project Chat · {activeChatProject.name}
                </h2>
              </div>
              <button
                type="button"
                aria-label="Close chat"
                onClick={() => setChatDrawerOpen(false)}
                className="rounded-md p-1.5 text-ink-muted hover:bg-well hover:text-ink"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <div className="min-h-0 flex-1 p-3">
              <ProjectChatPanel
                compact
                projectId={activeChatProject.id}
                projectName={activeChatProject.name}
                messages={activeChatMessages}
                senderName={currentSenderName}
                senderRole={currentOrgRole}
                onSendMessage={handleSendChatMessage}
                onSendToReingest={(msg) =>
                  void handleSendChatToReingest(activeChatProject, msg)
                }
              />
            </div>
          </div>
        </div>
      )}

      {/* Quick-Open Project Findings Assistant Slide-Over Drawer */}
      {botDrawerOpen && (
        <div
          className="no-print fixed inset-0 z-40 flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-label="Project Findings Assistant drawer"
        >
          <button
            type="button"
            aria-label="Close Ask Brief Bot drawer"
            onClick={() => setBotDrawerOpen(false)}
            className="fixed inset-0 bg-[#1b1b18]/35 backdrop-blur-[1px]"
          />
          <div className="relative z-10 flex h-full w-full max-w-lg flex-col border-l border-border-stone bg-surface shadow-2xl">
            <div className="flex items-center justify-between border-b border-border-stone px-4 py-3">
              <div className="flex items-center gap-2">
                <Bot className="h-4 w-4 text-[#2F4858]" aria-hidden="true" />
                <h2 className="text-sm font-semibold text-ink">
                  Ask Brief Bot · {activeChatProject.name}
                </h2>
              </div>
              <button
                type="button"
                aria-label="Close Brief Bot"
                onClick={() => setBotDrawerOpen(false)}
                className="rounded-md p-1.5 text-ink-muted hover:bg-well hover:text-ink"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <div className="min-h-0 flex-1 p-3">
              <ProjectBotPanel
                compact
                project={activeChatProject}
                reviewPayload={payload}
                history={botHistoryStore[activeChatProject.id] ?? []}
                onUpdateHistory={(next) =>
                  handleUpdateBotHistory(activeChatProject.id, next)
                }
              />
            </div>
          </div>
        </div>
      )}

      <VoiceBriefAssistant
        sidebarCollapsed={sidebarCollapsed}
        project={activeChatProject}
        reviewPayload={payload}
      />

      <Toast toast={toast} onDismiss={() => setToast(null)} />
      </div>
    </div>
  );
}
