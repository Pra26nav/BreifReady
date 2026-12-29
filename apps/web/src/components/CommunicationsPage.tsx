import { useEffect, useState, type FormEvent } from 'react';
import {
  Copy,
  ExternalLink,
  GitBranch,
  Hash,
  Mail,
  MessageCircle,
  MessageSquare,
  Pencil,
  Plus,
  Send,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  CHANNEL_CATEGORIES,
  CHANNEL_PLATFORMS,
  isValidChannelUrl,
  type ChannelCategory,
  type ChannelPlatform,
  type CommunicationChannel,
} from '../lib/communicationsStore';

interface CommunicationsPageProps {
  channels: CommunicationChannel[];
  activeProjectName: string;
  onSaveChannel: (channel: CommunicationChannel) => void;
  onDeleteChannel: (id: string) => void;
  onOpenInternalChat: () => void;
  onCopyLink: (url: string, label: string) => void;
}

type CategoryFilter = 'All' | ChannelCategory;

function getCategoryBadgeClass(category: ChannelCategory): string {
  switch (category) {
    case 'Community':
      return 'border-[#C4D0DA] bg-[#EEF2F5] text-[#2F4858]';
    case 'Team':
      return 'border-[#B8D7C4] bg-[#EBF2EE] text-[#1E4D36]';
    case 'Client':
      return 'border-[#E7C296] bg-[#FEF3E6] text-[#9A4B0E]';
  }
}

function PlatformIcon({ channel }: { channel: CommunicationChannel }) {
  if (channel.isInternalChat) {
    return <MessageSquare className="h-4 w-4" aria-hidden="true" />;
  }
  if (channel.isGitHub) {
    return <GitBranch className="h-4 w-4" aria-hidden="true" />;
  }
  switch (channel.platform) {
    case 'Slack':
      return <Hash className="h-4 w-4" aria-hidden="true" />;
    case 'Discord':
      return <Users className="h-4 w-4" aria-hidden="true" />;
    case 'WhatsApp':
      return <MessageCircle className="h-4 w-4" aria-hidden="true" />;
    case 'Telegram':
      return <Send className="h-4 w-4" aria-hidden="true" />;
    case 'Email':
      return <Mail className="h-4 w-4" aria-hidden="true" />;
    case 'Microsoft Teams':
    case 'Google Chat':
    default:
      return <MessageSquare className="h-4 w-4" aria-hidden="true" />;
  }
}

function getPlatformIconSurface(channel: CommunicationChannel): string {
  if (channel.isInternalChat) {
    return 'bg-[#1E4D36] text-white border-[#1E4D36]';
  }
  if (channel.isGitHub) {
    return 'bg-[#2F4858] text-white border-[#2F4858]';
  }
  switch (channel.platform) {
    case 'Slack':
      return 'bg-[#F2ECE1] text-[#2F4858] border-[#DFD9CE]';
    case 'Discord':
      return 'bg-[#EEF2F5] text-[#2F4858] border-[#C4D0DA]';
    case 'WhatsApp':
      return 'bg-[#EBF2EE] text-[#1E4D36] border-[#B8D7C4]';
    case 'Email':
      return 'bg-[#FEF3E6] text-[#9A4B0E] border-[#E7C296]';
    default:
      return 'bg-[#F6F3EC] text-[#2F4858] border-[#DFD9CE]';
  }
}

interface ChannelFormState {
  platform: ChannelPlatform;
  name: string;
  url: string;
  category: ChannelCategory;
  description: string;
  memberHint: string;
}

const EMPTY_FORM: ChannelFormState = {
  platform: 'Slack',
  name: '',
  url: '',
  category: 'Community',
  description: '',
  memberHint: '',
};

export function CommunicationsPage({
  channels,
  activeProjectName,
  onSaveChannel,
  onDeleteChannel,
  onOpenInternalChat,
  onCopyLink,
}: CommunicationsPageProps) {
  const [filter, setFilter] = useState<CategoryFilter>('All');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingChannel, setEditingChannel] =
    useState<CommunicationChannel | null>(null);
  const [form, setForm] = useState<ChannelFormState>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!modalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setModalOpen(false);
        setEditingChannel(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [modalOpen]);

  const filteredChannels =
    filter === 'All' ? channels : channels.filter((c) => c.category === filter);

  const countFor = (cat: CategoryFilter) =>
    cat === 'All'
      ? channels.length
      : channels.filter((c) => c.category === cat).length;

  const openAddModal = () => {
    setEditingChannel(null);
    setForm(EMPTY_FORM);
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (channel: CommunicationChannel) => {
    setEditingChannel(channel);
    setForm({
      platform: channel.platform,
      name: channel.name,
      url: channel.isInternalChat ? '' : channel.url,
      category: channel.category,
      description: channel.description,
      memberHint: channel.memberHint ?? '',
    });
    setFormError(null);
    setModalOpen(true);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmedName = form.name.trim();
    const trimmedUrl = form.url.trim();
    if (!trimmedName) {
      setFormError('Please enter a channel name.');
      return;
    }
    if (!editingChannel?.isInternalChat && !isValidChannelUrl(trimmedUrl)) {
      setFormError(
        'URL / Invite Link must start with https://, http://, or mailto:.',
      );
      return;
    }

    const saved: CommunicationChannel = {
      id:
        editingChannel?.id ??
        `comm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      platform: form.platform,
      name: trimmedName,
      url: editingChannel?.isInternalChat
        ? editingChannel.url
        : trimmedUrl,
      category: form.category,
      description:
        form.description.trim() ||
        'Custom channel saved to this local BriefReady workspace.',
      memberHint: form.memberHint.trim() || undefined,
      isInternalChat: editingChannel?.isInternalChat,
      isGitHub: editingChannel?.isGitHub,
      updatedAt: new Date().toISOString(),
    };

    onSaveChannel(saved);
    setModalOpen(false);
    setEditingChannel(null);
    setFormError(null);
  };

  return (
    <div className="min-h-[calc(100vh-58px)] bg-[#F6F3EC] px-4 py-6 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-[1280px] space-y-6">
        {/* Header */}
        <header className="flex flex-wrap items-start justify-between gap-4 border-b border-[#DFD9CE] pb-5">
          <div>
            <p className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#2F4858]">
              Workspace Directory
            </p>
            <h1 className="mt-1 font-serif text-3xl font-bold tracking-tight text-[#1E2E36]">
              Communications
            </h1>
            <p className="mt-1 text-sm text-[#5A6566]">
              Open your community and project channels in one place
            </p>
          </div>

          <button
            type="button"
            data-testid="add-channel-btn"
            onClick={openAddModal}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#1E4D36] px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#163A28]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add Channel
          </button>
        </header>

        {/* Category Filter Pill Tabs */}
        <div
          className="flex flex-wrap items-center gap-2"
          role="tablist"
          aria-label="Filter channels by category"
        >
          {(['All', ...CHANNEL_CATEGORIES] as const).map((tab) => {
            const active = filter === tab;
            return (
              <button
                key={tab}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => setFilter(tab)}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  active
                    ? 'border-[#1E4D36] bg-[#1E4D36] text-white'
                    : 'border-[#DFD9CE] bg-[#FAF8F4] text-[#2F4858] hover:border-[#1E4D36] hover:bg-[#EBF2EE]'
                }`}
              >
                <span>{tab}</span>
                <span
                  className={`rounded-full px-1.5 py-0 font-mono text-[10px] ${
                    active
                      ? 'bg-white/20 text-white'
                      : 'bg-[#ECE7DC] text-[#5A6566]'
                  }`}
                >
                  {countFor(tab)}
                </span>
              </button>
            );
          })}
        </div>

        {/* Channel Cards Grid */}
        {filteredChannels.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#DFD9CE] bg-[#FAF8F4] px-6 py-14 text-center">
            <MessageSquare
              className="mx-auto mb-3 h-6 w-6 text-[#859091]"
              aria-hidden="true"
            />
            <p className="text-sm font-semibold text-[#1E2E36]">
              No {filter.toLowerCase()} channels yet
            </p>
            <p className="mt-1 text-xs text-[#5A6566]">
              Add a Slack, Discord, WhatsApp, email, or custom invite link to
              keep every room handy.
            </p>
            <button
              type="button"
              onClick={openAddModal}
              className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[#1E4D36] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#163A28]"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Add Channel
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {filteredChannels.map((channel) => (
              <article
                key={channel.id}
                data-testid={`channel-card-${channel.id}`}
                className="flex flex-col rounded-2xl border border-[#DFD9CE] bg-[#FAF8F4] p-5 shadow-[0_2px_10px_rgba(30,46,54,0.04)] transition-colors hover:border-[#2F4858]/50"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${getPlatformIconSurface(channel)}`}
                    >
                      <PlatformIcon channel={channel} />
                    </span>
                    <div className="min-w-0">
                      <h2 className="truncate text-[14px] font-semibold text-[#1E2E36]">
                        {channel.name}
                      </h2>
                      <p className="font-mono text-[10.5px] text-[#5A6566]">
                        {channel.isInternalChat
                          ? 'Built-in BriefReady Chat'
                          : channel.isGitHub
                            ? 'GitHub'
                            : channel.platform}
                      </p>
                    </div>
                  </div>

                  <span
                    className={`shrink-0 rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-semibold ${getCategoryBadgeClass(channel.category)}`}
                  >
                    {channel.category}
                  </span>
                </div>

                <p className="mt-3.5 flex-1 text-[12.5px] leading-relaxed text-[#3D4849]">
                  {channel.description}
                </p>

                <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px] text-[#5A6566]">
                  {channel.memberHint && (
                    <span className="inline-flex items-center gap-1 rounded-md border border-[#E7E2D8] bg-white px-2 py-0.5 font-mono text-[10px]">
                      <span
                        className="h-1.5 w-1.5 rounded-full bg-[#1E4D36]"
                        aria-hidden="true"
                      />
                      {channel.memberHint}
                    </span>
                  )}
                  {channel.isInternalChat && (
                    <span className="truncate text-[10.5px] text-[#2F4858]">
                      Active: {activeProjectName}
                    </span>
                  )}
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#E7E2D8] pt-3.5">
                  {channel.isInternalChat ? (
                    <button
                      type="button"
                      onClick={onOpenInternalChat}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E4D36] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#163A28]"
                    >
                      Open Channel
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  ) : (
                    <a
                      href={channel.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E4D36] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#163A28]"
                    >
                      Open Channel
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  )}

                  {!channel.isInternalChat && (
                    <button
                      type="button"
                      onClick={() => onCopyLink(channel.url, channel.name)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#DFD9CE] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#2F4858] transition-colors hover:border-[#1E4D36] hover:text-[#1E4D36]"
                      title="Copy invite link"
                    >
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      Copy Link
                    </button>
                  )}

                  <div className="ml-auto flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEditModal(channel)}
                      aria-label={`Edit ${channel.name}`}
                      title="Edit channel"
                      className="rounded-lg p-1.5 text-[#5A6566] transition-colors hover:bg-[#EAE4D9] hover:text-[#1E2E36]"
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>

                    {!channel.isInternalChat && (
                      <button
                        type="button"
                        onClick={() => onDeleteChannel(channel.id)}
                        aria-label={`Remove ${channel.name}`}
                        title="Remove channel"
                        className="rounded-lg p-1.5 text-[#5A6566] transition-colors hover:bg-missing-bg hover:text-missing"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      {/* Add / Edit Channel Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={editingChannel ? 'Edit channel' : 'Add channel'}
        >
          <button
            type="button"
            aria-label="Close channel modal"
            onClick={() => {
              setModalOpen(false);
              setEditingChannel(null);
            }}
            className="fixed inset-0 bg-[#1b1b18]/40 backdrop-blur-[1px]"
          />

          <form
            onSubmit={handleSubmit}
            className="relative z-10 w-full max-w-md rounded-2xl border border-[#DFD9CE] bg-[#FAF8F4] p-6 shadow-2xl"
          >
            <div className="mb-4 flex items-center justify-between gap-2">
              <div>
                <h2 className="font-serif text-xl font-bold text-[#1E2E36]">
                  {editingChannel ? 'Edit Channel' : 'Add Channel'}
                </h2>
                <p className="text-xs text-[#5A6566]">
                  Saved locally in your browser workspace.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close"
                onClick={() => {
                  setModalOpen(false);
                  setEditingChannel(null);
                }}
                className="rounded-lg p-1.5 text-[#5A6566] hover:bg-[#EAE4D9] hover:text-[#1E2E36]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label
                    htmlFor="comm-platform"
                    className="block font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[#2F4858]"
                  >
                    Platform
                  </label>
                  <select
                    id="comm-platform"
                    value={form.platform}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        platform: e.target.value as ChannelPlatform,
                      }))
                    }
                    className="w-full rounded-lg border border-[#DFD9CE] bg-white px-2.5 py-2 text-xs text-[#1E2E36] focus:border-[#1E4D36] focus:outline-none focus:ring-2 focus:ring-[#1E4D36]/15"
                  >
                    {CHANNEL_PLATFORMS.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="comm-category"
                    className="block font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[#2F4858]"
                  >
                    Category
                  </label>
                  <select
                    id="comm-category"
                    value={form.category}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        category: e.target.value as ChannelCategory,
                      }))
                    }
                    className="w-full rounded-lg border border-[#DFD9CE] bg-white px-2.5 py-2 text-xs text-[#1E2E36] focus:border-[#1E4D36] focus:outline-none focus:ring-2 focus:ring-[#1E4D36]/15"
                  >
                    {CHANNEL_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="comm-name"
                  className="block font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[#2F4858]"
                >
                  Channel Name
                </label>
                <input
                  id="comm-name"
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, name: e.target.value }))
                  }
                  placeholder="#client-acme-redesign"
                  className="w-full rounded-lg border border-[#DFD9CE] bg-white px-3 py-2 text-xs text-[#1E2E36] placeholder:text-[#859091] focus:border-[#1E4D36] focus:outline-none focus:ring-2 focus:ring-[#1E4D36]/15"
                />
              </div>

              {!editingChannel?.isInternalChat && (
                <div className="space-y-1">
                  <label
                    htmlFor="comm-url"
                    className="block font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[#2F4858]"
                  >
                    URL / Invite Link
                  </label>
                  <input
                    id="comm-url"
                    type="text"
                    required
                    value={form.url}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, url: e.target.value }))
                    }
                    placeholder="https://discord.gg/... or mailto:team@studio.com"
                    className="w-full rounded-lg border border-[#DFD9CE] bg-white px-3 py-2 font-mono text-[11.5px] text-[#1E2E36] placeholder:text-[#859091] focus:border-[#1E4D36] focus:outline-none focus:ring-2 focus:ring-[#1E4D36]/15"
                  />
                </div>
              )}

              <div className="space-y-1">
                <label
                  htmlFor="comm-desc"
                  className="block font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[#2F4858]"
                >
                  Short Note
                </label>
                <textarea
                  id="comm-desc"
                  rows={2}
                  value={form.description}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, description: e.target.value }))
                  }
                  placeholder="What is this room used for?"
                  className="w-full rounded-lg border border-[#DFD9CE] bg-white px-3 py-2 text-xs text-[#1E2E36] placeholder:text-[#859091] focus:border-[#1E4D36] focus:outline-none focus:ring-2 focus:ring-[#1E4D36]/15"
                />
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="comm-hint"
                  className="block font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[#2F4858]"
                >
                  Member / Status Hint (optional)
                </label>
                <input
                  id="comm-hint"
                  type="text"
                  value={form.memberHint}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, memberHint: e.target.value }))
                  }
                  placeholder="e.g., 14 members · Active"
                  className="w-full rounded-lg border border-[#DFD9CE] bg-white px-3 py-2 text-xs text-[#1E2E36] placeholder:text-[#859091] focus:border-[#1E4D36] focus:outline-none focus:ring-2 focus:ring-[#1E4D36]/15"
                />
              </div>

              {formError && (
                <p
                  role="alert"
                  className="rounded-lg border border-missing-border bg-missing-bg px-3 py-2 text-xs font-medium text-missing"
                >
                  {formError}
                </p>
              )}
            </div>

            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setModalOpen(false);
                  setEditingChannel(null);
                }}
                className="rounded-lg border border-[#DFD9CE] bg-white px-3.5 py-2 text-xs font-semibold text-[#2F4858] hover:bg-[#F1EDE4]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#1E4D36] px-4 py-2 text-xs font-semibold text-white hover:bg-[#163A28]"
              >
                {editingChannel ? 'Save Changes' : 'Add Channel'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
