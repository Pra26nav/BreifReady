import { describe, expect, it } from 'vitest';
import {
  appendNotification,
  createSeedNotifications,
  getUnreadNotificationCount,
  markAllNotificationsRead,
  markNotificationRead,
} from '../src/lib/notificationsStore';

describe('notificationsStore', () => {
  it('seeds all four project-scoped notification kinds', () => {
    const items = createSeedNotifications();
    const kinds = new Set(items.map((i) => i.kind));
    expect(kinds.has('client_message')).toBe(true);
    expect(kinds.has('reingest_flip')).toBe(true);
    expect(kinds.has('tbc_warning')).toBe(true);
    expect(kinds.has('milestone_reminder')).toBe(true);
  });

  it('decrements unread count accurately when notifications are marked read', () => {
    const items = createSeedNotifications();
    let state = { items, readIds: [] as string[] };
    expect(getUnreadNotificationCount(state)).toBe(items.length);

    state = markNotificationRead(state, items[0]!.id);
    expect(getUnreadNotificationCount(state)).toBe(items.length - 1);

    // Idempotent duplicate mark
    state = markNotificationRead(state, items[0]!.id);
    expect(getUnreadNotificationCount(state)).toBe(items.length - 1);

    state = markAllNotificationsRead(state);
    expect(getUnreadNotificationCount(state)).toBe(0);
  });

  it('prepends new notifications and resets them as unread', () => {
    const items = createSeedNotifications();
    let state = markAllNotificationsRead({ items, readIds: [] });
    expect(getUnreadNotificationCount(state)).toBe(0);

    state = appendNotification(state, {
      id: 'notif-new-1',
      projectId: 'northside-clinic-intake',
      projectName: 'Northside Clinic Patient Intake Portal',
      kind: 'reingest_flip',
      title: 'Reply #2 flipped deadline to Confirmed',
      detail: 'Deadline updated to Q3 2026.',
      timestamp: new Date().toISOString(),
      target: { type: 'workspace', rightTab: 'audit' },
    });

    expect(state.items[0]?.id).toBe('notif-new-1');
    expect(getUnreadNotificationCount(state)).toBe(1);
  });
});
