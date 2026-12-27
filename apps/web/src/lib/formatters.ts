import type {
  BriefDeliverableItem,
  BriefScopeItem,
  ModelUsage,
  PrioritizedQuestion,
  RolePreset,
} from '@briefready/analyzer';
import { ROLE_PRESETS } from '@briefready/analyzer';

export interface EditableBriefState {
  projectTitle: string;
  summary: string;
  scopeItems: BriefScopeItem[];
  deliverablesChecklist: BriefDeliverableItem[];
  questions: PrioritizedQuestion[];
  preset: RolePreset;
  modelUsage: ModelUsage;
}

export function formatEditedBriefAsMarkdown(state: EditableBriefState): string {
  const presetName = ROLE_PRESETS[state.preset].name;
  const title = state.projectTitle.trim() || 'To be confirmed';
  const summary = state.summary.trim() || 'To be confirmed';
  const lines: string[] = [
    `# ${title}`,
    '',
    `- **Preset:** ${presetName}`,
    `- **Model:** ${state.modelUsage.provider} / ${state.modelUsage.model} (${state.modelUsage.mode})`,
    '',
    '## Summary',
    summary,
    '',
    '## Scope Items',
    ...(state.scopeItems.length > 0
      ? state.scopeItems.map(
          (item) =>
            `- **[${item.status}] ${item.label.trim() || 'Untitled item'}:** ${item.value.trim() || 'To be confirmed'}`,
        )
      : ['- To be confirmed']),
    '',
    '## Deliverables Checklist',
    ...(state.deliverablesChecklist.length > 0
      ? state.deliverablesChecklist.map((item) => {
          const box = item.status === 'Confirmed' ? '[x]' : '[ ]';
          return `- ${box} **${item.label.trim() || 'Deliverable'}** (${item.status}) — ${item.value.trim() || 'To be confirmed'}`;
        })
      : ['- [ ] To be confirmed']),
    '',
    '## Prioritized Client Questions',
    ...(state.questions.length > 0
      ? state.questions.map(
          (q, idx) =>
            `${idx + 1}. **[${q.priority.toUpperCase()}]** ${q.question.trim() || 'To be confirmed'}`,
        )
      : ['- None']),
  ];
  return lines.join('\n');
}

export function formatEditedBriefAsPlainText(state: EditableBriefState): string {
  const presetName = ROLE_PRESETS[state.preset].name;
  const lines: string[] = [
    `${(state.projectTitle || 'To be confirmed').toUpperCase()}`,
    `Preset: ${presetName}`,
    `Engine: ${state.modelUsage.provider} / ${state.modelUsage.model} (${state.modelUsage.mode})`,
    '',
    'SUMMARY',
    '-------',
    state.summary || 'To be confirmed',
    '',
    'SCOPE ITEMS',
    '-----------',
    ...(state.scopeItems.length > 0
      ? state.scopeItems.map(
          (item) =>
            `* [${item.status}] ${item.label || 'Untitled item'}: ${item.value || 'To be confirmed'}`,
        )
      : ['* To be confirmed']),
    '',
    'DELIVERABLES CHECKLIST',
    '----------------------',
    ...(state.deliverablesChecklist.length > 0
      ? state.deliverablesChecklist.map((item) => {
          const marker = item.status === 'Confirmed' ? '[x]' : '[ ]';
          return `${marker} ${item.label || 'Deliverable'} (${item.status}) - ${item.value || 'To be confirmed'}`;
        })
      : ['[ ] To be confirmed']),
    '',
    'PRIORITIZED CLIENT QUESTIONS',
    '----------------------------',
    ...(state.questions.length > 0
      ? state.questions.map(
          (q, idx) =>
            `${idx + 1}. [${q.priority.toUpperCase()}] ${q.question || 'To be confirmed'}`,
        )
      : ['None']),
  ];
  return lines.join('\n');
}

/**
 * Copies text using the Clipboard API with a fallback textarea path for
 * restricted contexts.
 */
export async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to legacy copy path.
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    textarea.style.pointerEvents = 'none';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}
