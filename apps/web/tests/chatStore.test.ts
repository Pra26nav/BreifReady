import { describe, expect, it } from 'vitest';
import {
  CHAT_MESSAGE_TAGS,
  appendChatMessage,
  canPostInChat,
  createSeedChatStore,
  getMessagesForProject,
  getSenderInitials,
} from '../src/lib/chatStore';

describe('chatStore', () => {
  it('seeds both internal and client channels for Northside Clinic Patient Intake Portal', () => {
    const store = createSeedChatStore();
    const internal = getMessagesForProject(
      store,
      'northside-clinic-intake',
      'internal',
    );
    const client = getMessagesForProject(
      store,
      'northside-clinic-intake',
      'client',
    );

    expect(internal.length).toBeGreaterThanOrEqual(2);
    expect(client.length).toBeGreaterThanOrEqual(2);
    expect(
      client.some((m) => m.body.includes('2027-02-18')),
    ).toBe(true);
    expect(
      getMessagesForProject(store, 'brand-new-empty-project'),
    ).toEqual([]);
  });

  it('appends messages strictly scoped by projectId and channel without mutating prior state', () => {
    const initial = createSeedChatStore();
    const beforeCount = getMessagesForProject(
      initial,
      'northside-clinic-intake',
      'client',
    ).length;

    const updated = appendChatMessage(initial, {
      id: 'msg-test-1',
      projectId: 'northside-clinic-intake',
      channel: 'client',
      senderName: 'Pranav Sharma',
      senderRole: 'Owner',
      timestamp: new Date().toISOString(),
      body: 'Shared updated clickable prototype link for review.',
      tag: 'progress',
    });

    expect(
      getMessagesForProject(initial, 'northside-clinic-intake', 'client').length,
    ).toBe(beforeCount);
    expect(
      getMessagesForProject(updated, 'northside-clinic-intake', 'client').length,
    ).toBe(beforeCount + 1);
    expect(
      getMessagesForProject(updated, 'client-portal-v1', 'client').some(
        (m) => m.id === 'msg-test-1',
      ),
    ).toBe(false);
  });

  it('enforces role-based posting permissions and valid tag options', () => {
    expect(canPostInChat('Owner')).toBe(true);
    expect(canPostInChat('Reviewer')).toBe(true);
    expect(canPostInChat('Viewer')).toBe(false);
    expect(CHAT_MESSAGE_TAGS.map((t) => t.id)).toEqual([
      'feedback',
      'progress',
      'blocker',
      'decision',
    ]);
    expect(getSenderInitials('Pranav Sharma')).toBe('PS');
  });
});
