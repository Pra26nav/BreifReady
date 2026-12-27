import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react';
import {
  Bookmark,
  CheckCircle2,
  Eraser,
  FileText,
  LogOut,
  MailPlus,
  Play,
} from 'lucide-react';
import {
  ROLE_PRESETS,
  ROLE_PRESET_LIST,
  type AuditEntry,
  type BriefDeliverableItem,
  type BriefScopeItem,
  type ExtractedItem,
  type PrioritizedQuestion,
  type ReviewPayload,
  type RolePreset,
  type VagueFlag,
} from '@briefready/analyzer';
import { runExtraction, runReingest, type TransportMode } from './lib/api';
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
import { ClientReplyDrawer } from './components/ClientReplyDrawer';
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
  // Default to Northside Clinic matching the Stitch Audit Workspace reference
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
    () => loadDefaultPreset() ?? initialSample.defaultPreset,
  );
  const [activeSampleId, setActiveSampleId] = useState<SampleRequest['id'] | null>(
    initialSample.id,
  );
  const [rawRequest, setRawRequest] = useState<string>(initialSample.text);
  const [analyzedText, setAnalyzedText] = useState<string>(initialSample.text);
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
        auditSource?: AuditEntry['source'];
        auditLabel?: string;
        toastOnDone?: string;
      },
    ) => {
      if (!text.trim()) return;
      const preserveEdits = opts?.preserveEdits ?? false;
      setIsExtracting(true);
      setSelection(null);
      try {
        const response = await runExtraction(text, targetPreset);
        const preservedCount = applyPayloadRespectingEdits(
          response.payload,
          preserveEdits,
        );
        setPayload(response.payload);
        setAnalyzedText(text);
        setTransport(response.transport);
        setLeftView('highlights');

        if (!preserveEdits) {
          setReplyCount(0);
          setFindingsFilter('all');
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
                  `Verification: ${response.payload.verification.validCount}/${response.payload.verification.checkedCount} quotes exact.`,
                ],
        };

        if (source === 'initial_extract' && !preserveEdits) {
          setAuditLog([entry]);
        } else {
          setAuditLog((prev) => [...prev, entry]);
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
    [applyPayloadRespectingEdits, showToast],
  );

  const initialPresetRef = useRef<RolePreset>(preset);
  useEffect(() => {
    void executeExtraction(initialSample.text, initialPresetRef.current, {
      preserveEdits: false,
      auditSource: 'initial_extract',
    });
  }, [executeExtraction, initialSample.text]);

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

  const handleMergeClientReply = async (replyText: string) => {
    if (!payload) return;
    const nextReplyNum = replyCount + 1;
    setIsMergingReply(true);
    try {
      const response = await runReingest({
        currentPayload: payload,
        currentSourceText: analyzedText,
        replyText,
        replyNumber: nextReplyNum,
        preset,
      });

      const preservedCount = applyPayloadRespectingEdits(
        response.result.payload,
        true,
      );

      setPayload(response.result.payload);
      setAnalyzedText(response.result.combinedSourceText);
      setRawRequest(response.result.combinedSourceText);
      setReplyCount(nextReplyNum);
      setTransport(response.transport);
      setIsReplyDrawerOpen(false);
      setLeftView('highlights');

      const auditWithPreserved: AuditEntry = {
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
      };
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
  const totalFindings = payload
    ? payload.confirmedItems.length +
      payload.unclearItems.length +
      payload.missingItems.length +
      payload.vagueFlags.length
    : 0;
  const manualEditCount = countManualEdits(manualEdits);
  const revisionLabel = `REV 1.${replyCount}`;

  return (
    <div className="min-h-screen bg-paper text-ink">
      <a
        href="#main-workspace"
        className="sr-only-focusable fixed top-2 left-2 z-50 rounded-md bg-brand px-3 py-2 text-xs font-semibold text-white"
      >
        Skip to audit workspace
      </a>

      {/* Top Two-Tier Editorial Header */}
      <header className="sticky top-0 z-20 bg-surface">
        {/* Row 1: Brand / Project Title / Preset Switcher / Re-Ingest Reply */}
        <div className="border-b border-border-stone">
          <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
            <div className="flex min-w-0 items-center gap-2.5">
              <div
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-brand text-white"
                aria-hidden="true"
              >
                <FileText className="h-4 w-4" />
              </div>
              <span className="font-serif text-[21px] font-bold leading-none tracking-tight text-ink">
                BriefReady
              </span>
              <span className="text-border-strong" aria-hidden="true">
                /
              </span>
              <h1 className="truncate text-[14px] font-semibold text-ink">
                {editedTitle || 'To be confirmed'}
              </h1>
              <button
                type="button"
                onClick={() => setRightTab('audit')}
                title="View revision & audit history"
                className="shrink-0 rounded border border-border-stone bg-well px-2 py-0.5 font-mono text-[10px] font-semibold tracking-wide text-ink-muted hover:border-border-strong hover:text-ink"
              >
                {revisionLabel}
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {/* Preset Segmented Pill Bar */}
              <div
                className="inline-flex items-center gap-0.5 rounded-lg border border-border-stone bg-well p-1"
                role="group"
                aria-label="Role preset template"
              >
                <span className="hidden px-2 font-mono text-[11px] font-medium text-ink-subtle sm:inline">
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
                      className={`rounded-md px-2.5 py-1 font-mono text-[11px] font-medium transition-colors ${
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
                disabled={!payload}
                onClick={() => requireAuthFor('save_brief', performSaveBrief)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-border-strong bg-surface px-2.5 py-2 text-xs font-semibold text-ink hover:bg-well disabled:opacity-45"
              >
                <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Save Brief</span>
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
                  requireAuthFor('reingest', () => setIsReplyDrawerOpen(true))
                }
                className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-45"
              >
                <MailPlus className="h-3.5 w-3.5" aria-hidden="true" />
                Re-Ingest Reply
              </button>

              {authUser && (
                <div className="inline-flex items-center gap-1.5 rounded-full border border-border-stone bg-well py-1 pr-1.5 pl-2.5 text-[11px]">
                  <span
                    className="font-semibold text-ink"
                    title={`${authUser.email} · default preset: ${authUser.defaultPreset}`}
                  >
                    {authUser.displayName.split(' ')[0]}
                  </span>
                  <button
                    type="button"
                    onClick={handleSignOut}
                    aria-label="Sign out"
                    title="Sign out"
                    className="rounded-full p-1 text-ink-muted hover:bg-surface hover:text-ink"
                  >
                    <LogOut className="h-3 w-3" aria-hidden="true" />
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Row 2: Honest Grounding & Audit Sub-Strip */}
        <div className="border-b border-border-stone bg-[#faf9f5]">
          <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-2 px-4 py-1.5 text-[11.5px] sm:px-6">
            <div className="flex flex-wrap items-center gap-1.5 text-ink-muted">
              <span
                className="inline-block h-2 w-2 rounded-full bg-[#2f6b26]"
                aria-hidden="true"
              />
              <span>
                {transport === 'api'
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
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[11px] text-ink-muted">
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

      {/* Main Two-Column Audit Workspace */}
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
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] text-ink-subtle">
                    {rawRequest.length} chars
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
                  vagueFlags={payload?.vagueFlags ?? []}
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

            {/* Underline Tab Bar matching Stitch Reference */}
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
                    {rightTab === 'findings' && (
                      <ReviewFindingsPanel
                        rawText={analyzedText}
                        confirmedItems={payload.confirmedItems}
                        unclearItems={payload.unclearItems}
                        missingItems={payload.missingItems}
                        vagueFlags={payload.vagueFlags}
                        selectedKey={selection?.key ?? null}
                        statusFilter={findingsFilter}
                        onStatusFilterChange={setFindingsFilter}
                        onSelectItem={handleSelectItem}
                        onSelectFlag={handleSelectFlag}
                        onAskClient={() => setRightTab('questions')}
                      />
                    )}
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

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
