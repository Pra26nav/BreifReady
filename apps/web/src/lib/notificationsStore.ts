export type NotificationKind =
  | 'client_message'
  | 'reingest_flip'
  | 'tbc_warning'
  | 'milestone_reminder';

export type NotificationTarget =
  | {
      type: 'project_details';
      projectId: string;
      tab: 'overview' | 'agreement' | 'chat' | 'ask';
    }
  | {
      type: 'workspace';
      rightTab: 'findings' | 'brief' | 'questions' | 'audit';
      briefId?: string;
    };

export interface NotificationItem {
  id: string;
  projectId?: string;
  projectName: string;
  kind: NotificationKind;
  title: string;
  detail: string;
  timestamp: string;
  target: NotificationTarget;
}

export interface NotificationsState {
  items: NotificationItem[];
  readIds: string[];
}

const NOTIFICATIONS_STORAGE_KEY = 'briefready.notifications.v1';
const MAX_NOTIFICATIONS = 30;

export function createSeedNotifications(): NotificationItem[] {
  const now = Date.now();
  return [
    {
      id: 'notif-seed-client-msg',
      projectId: 'northside-clinic-intake',
      projectName: 'Northside Clinic Patient Intake Portal',
      kind: 'client_message',
      title: 'New client message in Feedback channel',
      detail:
        'Dr. Elena Vance shared confirmation notes on insurance card upload flow and mobile SMS link.',
      timestamp: new Date(now - 18 * 60 * 1000).toISOString(),
      target: {
        type: 'project_details',
        projectId: 'northside-clinic-intake',
        tab: 'chat',
      },
    },
    {
      id: 'notif-seed-reingest-flip',
      projectId: 'northside-clinic-intake',
      projectName: 'Northside Clinic Patient Intake Portal',
      kind: 'reingest_flip',
      title: 'Re-Ingest flipped item: Unclear → Confirmed',
      detail:
        'Quote-anchored update resolved delivery phase scope after client reply merge.',
      timestamp: new Date(now - 2 * 60 * 60 * 1000).toISOString(),
      target: {
        type: 'workspace',
        rightTab: 'audit',
      },
    },
    {
      id: 'notif-seed-tbc-warning',
      projectId: 'northside-clinic-intake',
      projectName: 'Northside Clinic Patient Intake Portal',
      kind: 'tbc_warning',
      title: 'To be confirmed blocker & vague phrase flagged',
      detail:
        '"clean modern look" remains unverified and content_owner needs explicit confirmation before sign-off.',
      timestamp: new Date(now - 5 * 60 * 60 * 1000).toISOString(),
      target: {
        type: 'workspace',
        rightTab: 'questions',
      },
    },
    {
      id: 'notif-seed-milestone',
      projectId: 'northside-clinic-intake',
      projectName: 'Northside Clinic Patient Intake Portal',
      kind: 'milestone_reminder',
      title: 'Upcoming Milestone 1 review reminder',
      detail:
        'Check Service Agreement §2 timeline and verify payment schedule before prototype kickoff.',
      timestamp: new Date(now - 22 * 60 * 60 * 1000).toISOString(),
      target: {
        type: 'project_details',
        projectId: 'northside-clinic-intake',
        tab: 'agreement',
      },
    },
  ];
}

export function loadNotificationsState(): NotificationsState {
  try {
    if (typeof window === 'undefined') {
      return { items: createSeedNotifications(), readIds: [] };
    }
    const raw = window.localStorage.getItem(NOTIFICATIONS_STORAGE_KEY);
    if (!raw) {
      return { items: createSeedNotifications(), readIds: [] };
    }
    const parsed = JSON.parse(raw) as Partial<NotificationsState>;
    const items =
      Array.isArray(parsed.items) && parsed.items.length > 0
        ? (parsed.items as NotificationItem[])
        : createSeedNotifications();
    const readIds = Array.isArray(parsed.readIds)
      ? parsed.readIds.filter((id): id is string => typeof id === 'string')
      : [];
    return { items, readIds };
  } catch {
    return { items: createSeedNotifications(), readIds: [] };
  }
}

export function saveNotificationsState(state: NotificationsState): void {
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(
        NOTIFICATIONS_STORAGE_KEY,
        JSON.stringify({
          items: state.items.slice(0, MAX_NOTIFICATIONS),
          readIds: state.readIds.slice(-100),
        }),
      );
    }
  } catch {
    // Ignore storage quota failures.
  }
}

export function appendNotification(
  state: NotificationsState,
  item: NotificationItem,
): NotificationsState {
  const deduped = state.items.filter((existing) => existing.id !== item.id);
  return {
    items: [item, ...deduped].slice(0, MAX_NOTIFICATIONS),
    readIds: state.readIds.filter((id) => id !== item.id),
  };
}

export function markNotificationRead(
  state: NotificationsState,
  id: string,
): NotificationsState {
  if (state.readIds.includes(id)) return state;
  return {
    ...state,
    readIds: [...state.readIds, id],
  };
}

export function markAllNotificationsRead(
  state: NotificationsState,
): NotificationsState {
  const nextRead = new Set(state.readIds);
  for (const item of state.items) {
    nextRead.add(item.id);
  }
  return {
    ...state,
    readIds: Array.from(nextRead),
  };
}

export function getUnreadNotificationCount(state: NotificationsState): number {
  const readSet = new Set(state.readIds);
  return state.items.reduce(
    (count, item) => count + (readSet.has(item.id) ? 0 : 1),
    0,
  );
}

export function formatNotificationTime(iso: string): string {
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return 'Just now';
  const diffMin = Math.max(0, Math.round((Date.now() - ts) / 60000));
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.round(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.round(diffHr / 24);
  return `${diffDay}d ago`;
}
