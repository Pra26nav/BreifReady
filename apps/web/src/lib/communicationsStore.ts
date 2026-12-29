export type ChannelPlatform =
  | 'Slack'
  | 'Discord'
  | 'WhatsApp'
  | 'Telegram'
  | 'Microsoft Teams'
  | 'Google Chat'
  | 'Email'
  | 'Other';

export type ChannelCategory = 'Community' | 'Team' | 'Client';

export const CHANNEL_PLATFORMS: readonly ChannelPlatform[] = [
  'Slack',
  'Discord',
  'WhatsApp',
  'Telegram',
  'Microsoft Teams',
  'Google Chat',
  'Email',
  'Other',
];

export const CHANNEL_CATEGORIES: readonly ChannelCategory[] = [
  'Community',
  'Team',
  'Client',
];

export interface CommunicationChannel {
  id: string;
  platform: ChannelPlatform;
  name: string;
  url: string;
  category: ChannelCategory;
  description: string;
  memberHint?: string;
  isInternalChat?: boolean;
  isGitHub?: boolean;
  updatedAt: string;
}

const COMMUNICATIONS_STORAGE_KEY = 'briefready.communications.v1';

export function isValidChannelUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  return /^(https?:\/\/|mailto:)/i.test(trimmed);
}

export function createSeedChannels(): CommunicationChannel[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'comm-slack-workspace',
      platform: 'Slack',
      name: '#briefready-workspace',
      url: 'https://app.slack.com/client',
      category: 'Team',
      description:
        'Daily scoping threads, design sprint standups, and quick quote-check huddles with teammates.',
      memberHint: 'Active · Team workspace',
      updatedAt: now,
    },
    {
      id: 'comm-discord-community',
      platform: 'Discord',
      name: 'Freelancers & Builders Server',
      url: 'https://discord.com/app',
      category: 'Community',
      description:
        'Share brief templates, pricing lessons, and scope-creep defenses with independent builders.',
      memberHint: 'Community server',
      updatedAt: now,
    },
    {
      id: 'comm-whatsapp-clients',
      platform: 'WhatsApp',
      name: 'WhatsApp Community · Check-ins',
      url: 'https://chat.whatsapp.com/',
      category: 'Client',
      description:
        'Fast async client check-ins, kickoff reminders, and milestone delivery pings on mobile.',
      memberHint: 'Async mobile updates',
      updatedAt: now,
    },
    {
      id: 'comm-github-discussions',
      platform: 'Other',
      name: 'GitHub Discussions',
      url: 'https://github.com/discussions',
      category: 'Community',
      description:
        'Open-source feedback, feature requests, bug reports, and architecture Q&A.',
      memberHint: 'Open discussions',
      isGitHub: true,
      updatedAt: now,
    },
    {
      id: 'comm-internal-chat',
      platform: 'Other',
      name: 'Internal Project Chat',
      url: '#internal-project-chat',
      category: 'Team',
      description:
        'Jump straight into the active project’s built-in Team & Client Feedback channels with Re-Ingest shortcuts.',
      memberHint: 'Built-in · Synced locally',
      isInternalChat: true,
      updatedAt: now,
    },
  ];
}

export function loadCommunicationChannels(): CommunicationChannel[] {
  try {
    if (typeof window === 'undefined') return createSeedChannels();
    const raw = window.localStorage.getItem(COMMUNICATIONS_STORAGE_KEY);
    if (!raw) return createSeedChannels();
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return createSeedChannels();
    }
    return parsed as CommunicationChannel[];
  } catch {
    return createSeedChannels();
  }
}

export function saveCommunicationChannels(
  channels: CommunicationChannel[],
): void {
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(
        COMMUNICATIONS_STORAGE_KEY,
        JSON.stringify(channels),
      );
    }
  } catch {
    // Ignore storage quota failures.
  }
}

export function upsertCommunicationChannel(
  channels: CommunicationChannel[],
  channel: CommunicationChannel,
): CommunicationChannel[] {
  const exists = channels.some((c) => c.id === channel.id);
  if (exists) {
    return channels.map((c) => (c.id === channel.id ? channel : c));
  }
  return [channel, ...channels];
}

export function removeCommunicationChannel(
  channels: CommunicationChannel[],
  id: string,
): CommunicationChannel[] {
  return channels.filter((c) => c.id !== id);
}
