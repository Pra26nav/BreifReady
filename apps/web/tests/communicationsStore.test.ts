import { describe, expect, it } from 'vitest';
import {
  createSeedChannels,
  isValidChannelUrl,
  removeCommunicationChannel,
  upsertCommunicationChannel,
} from '../src/lib/communicationsStore';
import { parseAppRoute } from '../src/lib/onboardingStore';

describe('communicationsStore', () => {
  it('validates channel URLs strictly to https://, http://, or mailto:', () => {
    expect(isValidChannelUrl('https://discord.gg/briefready')).toBe(true);
    expect(isValidChannelUrl('http://localhost:8080/chat')).toBe(true);
    expect(isValidChannelUrl('mailto:team@acmestudio.com')).toBe(true);
    expect(isValidChannelUrl('javascript:alert(1)')).toBe(false);
    expect(isValidChannelUrl('ftp://files.example.com')).toBe(false);
    expect(isValidChannelUrl('')).toBe(false);
    expect(isValidChannelUrl('not-a-url')).toBe(false);
  });

  it('seeds Slack, Discord, WhatsApp, GitHub Discussions, and Internal Project Chat', () => {
    const seeds = createSeedChannels();
    const names = seeds.map((s) => s.name.toLowerCase());
    expect(names.some((n) => n.includes('briefready-workspace'))).toBe(true);
    expect(names.some((n) => n.includes('freelancers & builders'))).toBe(true);
    expect(names.some((n) => n.includes('whatsapp'))).toBe(true);
    expect(names.some((n) => n.includes('github discussions'))).toBe(true);
    expect(seeds.some((s) => s.isInternalChat)).toBe(true);
  });

  it('supports adding, editing, and removing custom channels', () => {
    let list = createSeedChannels();
    const initialCount = list.length;

    const custom = {
      id: 'comm-custom-1',
      platform: 'Telegram' as const,
      name: 'Client Ops Telegram',
      url: 'https://t.me/briefreadyops',
      category: 'Client' as const,
      description: 'Quick launch day pings.',
      updatedAt: new Date().toISOString(),
    };

    list = upsertCommunicationChannel(list, custom);
    expect(list.length).toBe(initialCount + 1);
    expect(list[0]?.id).toBe('comm-custom-1');

    list = upsertCommunicationChannel(list, {
      ...custom,
      name: 'Updated Telegram Room',
    });
    expect(list.length).toBe(initialCount + 1);
    expect(list.find((c) => c.id === 'comm-custom-1')?.name).toBe(
      'Updated Telegram Room',
    );

    list = removeCommunicationChannel(list, 'comm-custom-1');
    expect(list.length).toBe(initialCount);
  });

  it('parses /communications route cleanly', () => {
    expect(parseAppRoute('/communications')).toEqual({ kind: 'communications' });
    expect(parseAppRoute('/communications/')).toEqual({ kind: 'communications' });
  });
});
