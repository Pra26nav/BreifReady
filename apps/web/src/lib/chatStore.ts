import type { OrgRole } from './organizations';

export type ChatChannel = 'internal' | 'client';

export type ChatMessageTag = 'feedback' | 'progress' | 'blocker' | 'decision';

export const CHAT_MESSAGE_TAGS: Array<{
  id: ChatMessageTag;
  label: string;
}> = [
  { id: 'feedback', label: 'Feedback' },
  { id: 'progress', label: 'Progress' },
  { id: 'blocker', label: 'Blocker' },
  { id: 'decision', label: 'Decision' },
];

export interface ChatMessage {
  id: string;
  projectId: string;
  channel: ChatChannel;
  senderName: string;
  senderRole: OrgRole;
  timestamp: string;
  body: string;
  replyToId?: string;
  linkedClaimId?: string;
  tag?: ChatMessageTag;
}

export type ChatStore = Record<string, ChatMessage[]>;

const CHAT_STORAGE_KEY = 'briefready.chat.v1';

export function canPostInChat(role: OrgRole): boolean {
  return role === 'Owner' || role === 'Reviewer';
}

export function getSenderInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'BR';
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ''}${parts[1]![0] ?? ''}`.toUpperCase();
}

export function formatChatTimestamp(iso: string): string {
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return '';
  const date = new Date(ts);
  const now = new Date();
  const isSameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();

  const time = date.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });
  if (isSameDay) return `Today · ${time}`;

  const day = date.toLocaleDateString([], {
    month: 'short',
    day: 'numeric',
  });
  return `${day} · ${time}`;
}

export function createSeedChatStore(): ChatStore {
  const now = Date.now();
  const minsAgo = (m: number) => new Date(now - m * 60_000).toISOString();

  return {
    'northside-clinic-intake': [
      {
        id: 'msg-nc-int-1',
        projectId: 'northside-clinic-intake',
        channel: 'internal',
        senderName: 'Michael Johnson',
        senderRole: 'Owner',
        timestamp: minsAgo(260),
        body: 'Flagged "clean modern look" and "fast mobile experience" in Findings — let us get visual references and concrete mobile load targets before locking the Figma scope.',
        tag: 'blocker',
      },
      {
        id: 'msg-nc-int-2',
        projectId: 'northside-clinic-intake',
        channel: 'internal',
        senderName: 'Maya Patel',
        senderRole: 'Reviewer',
        timestamp: minsAgo(215),
        replyToId: 'msg-nc-int-1',
        body: 'Agreed. Also confirming EHR sync stays explicitly Out of Scope for Phase 1 so the clinical board signs off on clickable prototypes first.',
        tag: 'decision',
      },
      {
        id: 'msg-nc-int-3',
        projectId: 'northside-clinic-intake',
        channel: 'internal',
        senderName: 'Michael Johnson',
        senderRole: 'Owner',
        timestamp: minsAgo(90),
        body: 'Drafted the Freelance Service Agreement tab with ₹1,50,000 split across 3 milestones. Still waiting for Dr. Vance to confirm exact calendar dates.',
        tag: 'progress',
      },
      {
        id: 'msg-nc-cli-1',
        projectId: 'northside-clinic-intake',
        channel: 'client',
        senderName: 'Michael Johnson',
        senderRole: 'Owner',
        timestamp: minsAgo(180),
        body: 'Hi Dr. Vance — we have anchored the Phase 1 prototype scope in BriefReady. Could you confirm your target calendar deadline and who owns final copy and brand assets?',
        tag: 'progress',
      },
      {
        id: 'msg-nc-cli-2',
        projectId: 'northside-clinic-intake',
        channel: 'client',
        senderName: 'Dr. Elena Vance',
        senderRole: 'Owner',
        timestamp: minsAgo(48),
        replyToId: 'msg-nc-cli-1',
        body: 'Deadline is 2027-02-18 for the clinical board review. Content owner: Dr. Elena Vance will deliver final intake copy and the Northside Clinic brand guidelines PDF by 2027-01-10. Definition of done: clickable Figma prototype signed off by the board.',
        tag: 'feedback',
      },
    ],
    'client-portal-v1': [
      {
        id: 'msg-cp-int-1',
        projectId: 'client-portal-v1',
        channel: 'internal',
        senderName: 'Michael Johnson',
        senderRole: 'Owner',
        timestamp: minsAgo(320),
        body: 'Budget ($18,000) and React constraint are confirmed. Still missing content_owner and explicit QA acceptance criteria.',
        tag: 'blocker',
      },
      {
        id: 'msg-cp-cli-1',
        projectId: 'client-portal-v1',
        channel: 'client',
        senderName: 'Account Ops Lead',
        senderRole: 'Owner',
        timestamp: minsAgo(140),
        body: 'Please prioritize the active projects dashboard and CSV export first so our managers can test before May 15.',
        tag: 'feedback',
      },
    ],
    'northwind-partner-portal': [
      {
        id: 'msg-nw-int-1',
        projectId: 'northwind-partner-portal',
        channel: 'internal',
        senderName: 'Maya Patel',
        senderRole: 'Owner',
        timestamp: minsAgo(195),
        body: 'All 5 canonical decisions are green on Northwind! Moving straight to staging deployment checklist.',
        tag: 'decision',
      },
      {
        id: 'msg-nw-cli-1',
        projectId: 'northwind-partner-portal',
        channel: 'client',
        senderName: 'Maya Patel',
        senderRole: 'Owner',
        timestamp: minsAgo(75),
        body: 'Quick progress update: SSO login flow and deals status filter are ready for staging review on 2027-02-12.',
        tag: 'progress',
      },
    ],
  };
}

export function loadChatStore(): ChatStore {
  try {
    if (typeof window === 'undefined') return createSeedChatStore();
    const raw = window.localStorage.getItem(CHAT_STORAGE_KEY);
    if (!raw) return createSeedChatStore();
    const parsed = JSON.parse(raw) as ChatStore;
    if (!parsed || typeof parsed !== 'object') return createSeedChatStore();
    return parsed;
  } catch {
    return createSeedChatStore();
  }
}

export function saveChatStore(store: ChatStore): void {
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(store));
    }
  } catch {
    // Ignore storage quota / privacy failures.
  }
}

export function getMessagesForProject(
  store: ChatStore,
  projectId: string,
  channel?: ChatChannel,
): ChatMessage[] {
  const list = store[projectId] ?? [];
  const filtered = channel ? list.filter((m) => m.channel === channel) : list;
  return [...filtered].sort((a, b) => a.timestamp.localeCompare(b.timestamp));
}

export function appendChatMessage(
  store: ChatStore,
  message: ChatMessage,
): ChatStore {
  const existing = store[message.projectId] ?? [];
  return {
    ...store,
    [message.projectId]: [...existing, message],
  };
}
