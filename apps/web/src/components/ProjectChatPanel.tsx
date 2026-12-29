import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import {
  AlertTriangle,
  CornerUpLeft,
  Eye,
  Lock,
  MailPlus,
  MessageSquare,
  Send,
  Users,
  X,
} from 'lucide-react';
import type { OrgRole } from '../lib/organizations';
import {
  CHAT_MESSAGE_TAGS,
  canPostInChat,
  formatChatTimestamp,
  getSenderInitials,
  type ChatChannel,
  type ChatMessage,
  type ChatMessageTag,
} from '../lib/chatStore';

interface ProjectChatPanelProps {
  projectId: string;
  projectName: string;
  messages: ChatMessage[];
  senderName: string;
  senderRole: OrgRole;
  compact?: boolean;
  onSendMessage: (msg: Omit<ChatMessage, 'id' | 'timestamp'>) => void;
  onSendToReingest?: (message: ChatMessage) => void;
}

function tagPillClass(tag: ChatMessageTag): string {
  switch (tag) {
    case 'feedback':
      return 'border-[#c4d0da] bg-[#eef2f5] text-[#2F4858]';
    case 'progress':
      return 'border-confirmed-border/70 bg-confirmed-bg text-confirmed';
    case 'blocker':
      return 'border-missing-border/70 bg-missing-bg text-missing';
    case 'decision':
      return 'border-unclear-border/70 bg-unclear-bg text-unclear';
  }
}

export function ProjectChatPanel({
  projectId,
  projectName,
  messages,
  senderName,
  senderRole,
  compact = false,
  onSendMessage,
  onSendToReingest,
}: ProjectChatPanelProps) {
  const [channel, setChannel] = useState<ChatChannel>('internal');
  const [draft, setDraft] = useState('');
  const [selectedTag, setSelectedTag] = useState<ChatMessageTag | undefined>(
    undefined,
  );
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  const listEndRef = useRef<HTMLDivElement | null>(null);

  const allowPost = canPostInChat(senderRole);

  const internalCount = useMemo(
    () => messages.filter((m) => m.channel === 'internal').length,
    [messages],
  );
  const clientCount = useMemo(
    () => messages.filter((m) => m.channel === 'client').length,
    [messages],
  );

  const channelMessages = useMemo(
    () =>
      messages
        .filter((m) => m.channel === channel)
        .sort((a, b) => a.timestamp.localeCompare(b.timestamp)),
    [messages, channel],
  );

  // Reset reply preview whenever project or channel changes.
  useEffect(() => {
    setReplyTo(null);
  }, [projectId, channel]);

  useEffect(() => {
    listEndRef.current?.scrollIntoView({ behavior: 'auto', block: 'end' });
  }, [channelMessages.length, projectId, channel]);

  const handleSend = () => {
    const body = draft.trim();
    if (!body || !allowPost) return;
    onSendMessage({
      projectId,
      channel,
      senderName,
      senderRole,
      body,
      replyToId: replyTo?.id,
      tag: selectedTag,
    });
    setDraft('');
    setReplyTo(null);
    setSelectedTag(undefined);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const isClient = channel === 'client';

  return (
    <div
      className={`flex flex-col overflow-hidden rounded-xl border border-border-stone bg-surface ${
        compact ? 'h-full' : 'min-h-[560px]'
      }`}
    >
      {/* Channel Switcher Header */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-border-stone bg-[#faf9f5] px-4 py-3">
        <div
          className="inline-flex rounded-lg border border-border-stone bg-well p-1"
          role="tablist"
          aria-label="Project chat channels"
        >
          <button
            role="tab"
            type="button"
            aria-selected={channel === 'internal'}
            onClick={() => setChannel('internal')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
              channel === 'internal'
                ? 'border border-brand/30 bg-brand text-white shadow-xs'
                : 'border border-transparent text-ink-muted hover:text-ink'
            }`}
          >
            <Lock className="h-3 w-3" aria-hidden="true" />
            <span>Team (Internal)</span>
            <span
              className={`rounded px-1.5 py-0 font-mono text-[10px] ${
                channel === 'internal'
                  ? 'bg-white/20 text-white'
                  : 'bg-surface text-ink-subtle'
              }`}
            >
              {internalCount}
            </span>
          </button>

          <button
            role="tab"
            type="button"
            aria-selected={channel === 'client'}
            onClick={() => setChannel('client')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
              channel === 'client'
                ? 'border border-[#2F4858] bg-[#2F4858] text-white shadow-xs'
                : 'border border-transparent text-ink-muted hover:text-ink'
            }`}
          >
            <Users className="h-3 w-3" aria-hidden="true" />
            <span>Client Feedback &amp; Progress</span>
            <span
              className={`rounded px-1.5 py-0 font-mono text-[10px] ${
                channel === 'client'
                  ? 'bg-white/20 text-white'
                  : 'bg-surface text-ink-subtle'
              }`}
            >
              {clientCount}
            </span>
          </button>
        </div>

        <span className="truncate font-mono text-[10.5px] text-ink-subtle">
          {projectName}
        </span>
      </div>

      {/* Channel Visibility Banner (Prevents Accidental Internal Leaks) */}
      {isClient ? (
        <div
          role="status"
          className="flex items-center gap-2 border-b border-[#d9c19c] bg-[#f7efe0] px-4 py-2 text-xs font-medium text-[#6b491c]"
        >
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>
            Visible to client — use Team channel for internal notes.
          </span>
        </div>
      ) : (
        <div className="flex items-center gap-2 border-b border-border-stone bg-brand-soft/45 px-4 py-1.5 text-[11.5px] font-medium text-confirmed">
          <Lock className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span>Private team channel — hidden from clients.</span>
        </div>
      )}

      {/* Messages Feed */}
      <div
        className={`flex-1 space-y-3 overflow-y-auto p-4 ${
          isClient ? 'bg-[#faf8f4]/70' : 'bg-paper/40'
        }`}
        aria-live="polite"
        aria-label={`${isClient ? 'Client' : 'Team'} messages for ${projectName}`}
      >
        {channelMessages.length === 0 ? (
          <div className="flex h-48 flex-col items-center justify-center rounded-xl border border-dashed border-border-strong bg-surface p-6 text-center">
            <MessageSquare
              className="mb-2 h-6 w-6 text-ink-subtle"
              aria-hidden="true"
            />
            <p className="text-sm font-semibold text-ink">
              No {isClient ? 'client' : 'team'} messages yet
            </p>
            <p className="mt-1 max-w-sm text-xs text-ink-muted">
              {isClient
                ? 'Share milestone updates or capture client feedback here. Any client message can be sent straight to Re-Ingest.'
                : 'Start a private note with your team about scope risks, blockers, or decisions.'}
            </p>
          </div>
        ) : (
          channelMessages.map((msg) => {
            const parent = msg.replyToId
              ? messages.find((m) => m.id === msg.replyToId)
              : undefined;
            const isOwn =
              msg.senderName.toLowerCase() === senderName.toLowerCase();

            return (
              <article
                key={msg.id}
                className={`rounded-xl border p-3.5 transition-colors ${
                  isOwn
                    ? isClient
                      ? 'border-[#c4d0da] bg-[#f3f6f8]'
                      : 'border-confirmed-border/60 bg-brand-soft/45'
                    : 'border-border-stone bg-surface'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[10px] font-bold text-white ${
                        isClient ? 'bg-[#2F4858]' : 'bg-brand'
                      }`}
                      aria-hidden="true"
                    >
                      {getSenderInitials(msg.senderName)}
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-xs font-semibold text-ink">
                        {msg.senderName}
                      </span>
                      <span className="rounded-full border border-border-stone bg-well px-1.5 py-0 font-mono text-[9.5px] font-semibold text-ink-muted">
                        {msg.senderRole}
                      </span>
                      {msg.tag && (
                        <span
                          className={`rounded-full border px-2 py-0 text-[10px] font-semibold capitalize ${tagPillClass(msg.tag)}`}
                        >
                          {msg.tag}
                        </span>
                      )}
                    </div>
                  </div>
                  <span className="font-mono text-[10px] text-ink-subtle">
                    {formatChatTimestamp(msg.timestamp)}
                  </span>
                </div>

                {/* Lightweight Reply / Thread Preview */}
                {parent && (
                  <div className="mt-2 ml-9 flex items-start gap-1.5 rounded-md border-l-2 border-border-strong bg-well/70 px-2.5 py-1.5 text-[11px] text-ink-muted">
                    <CornerUpLeft
                      className="mt-0.5 h-3 w-3 shrink-0"
                      aria-hidden="true"
                    />
                    <span className="line-clamp-2">
                      <strong className="text-ink">{parent.senderName}:</strong>{' '}
                      {parent.body}
                    </span>
                  </div>
                )}

                <p className="mt-2 ml-9 whitespace-pre-wrap break-words text-[13px] leading-relaxed text-ink">
                  {msg.body}
                </p>

                {/* Message Actions */}
                <div className="mt-2.5 ml-9 flex flex-wrap items-center gap-2">
                  {allowPost && (
                    <button
                      type="button"
                      onClick={() => setReplyTo(msg)}
                      className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-medium text-ink-muted hover:bg-well hover:text-ink"
                    >
                      <CornerUpLeft className="h-3 w-3" aria-hidden="true" />
                      Reply
                    </button>
                  )}

                  {isClient && onSendToReingest && (
                    <button
                      type="button"
                      onClick={() => onSendToReingest(msg)}
                      className="inline-flex items-center gap-1 rounded-md border border-brand/35 bg-brand-soft px-2 py-0.5 text-[11px] font-semibold text-brand hover:bg-brand hover:text-white"
                    >
                      <MailPlus className="h-3 w-3" aria-hidden="true" />
                      Send to Re-Ingest
                    </button>
                  )}
                </div>
              </article>
            );
          })
        )}
        <div ref={listEndRef} />
      </div>

      {/* Composer / Viewer Read-Only Notice */}
      <div className="border-t border-border-stone bg-surface p-3.5">
        {!allowPost ? (
          <div className="flex items-center gap-2 rounded-lg border border-border-stone bg-well px-3 py-2.5 text-xs text-ink-muted">
            <Eye className="h-4 w-4 shrink-0 text-ink-subtle" aria-hidden="true" />
            <span>
              <strong>Viewer role:</strong> read-only access in both channels.
              Switch to an Owner or Reviewer account to post.
            </span>
          </div>
        ) : (
          <div className="space-y-2.5">
            {replyTo && (
              <div className="flex items-center justify-between gap-2 rounded-md border border-border-stone bg-well px-2.5 py-1.5 text-[11px] text-ink-muted">
                <span className="truncate">
                  Replying to{' '}
                  <strong className="text-ink">{replyTo.senderName}:</strong>{' '}
                  {replyTo.body}
                </span>
                <button
                  type="button"
                  aria-label="Cancel reply"
                  onClick={() => setReplyTo(null)}
                  className="rounded p-0.5 hover:bg-surface hover:text-ink"
                >
                  <X className="h-3 w-3" aria-hidden="true" />
                </button>
              </div>
            )}

            {/* Optional Message Tag Selector */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-ink-subtle">
                Tag:
              </span>
              {CHAT_MESSAGE_TAGS.map((tagOpt) => {
                const active = selectedTag === tagOpt.id;
                return (
                  <button
                    key={tagOpt.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() =>
                      setSelectedTag((prev) =>
                        prev === tagOpt.id ? undefined : tagOpt.id,
                      )
                    }
                    className={`rounded-full border px-2 py-0.5 text-[10.5px] font-semibold transition-colors ${
                      active
                        ? tagPillClass(tagOpt.id)
                        : 'border-border-stone bg-well text-ink-muted hover:text-ink'
                    }`}
                  >
                    {tagOpt.label}
                  </button>
                );
              })}
            </div>

            <div className="flex items-end gap-2">
              <label htmlFor={`chat-input-${projectId}`} className="sr-only">
                Write a message to {isClient ? 'Client' : 'Team'} channel
              </label>
              <textarea
                id={`chat-input-${projectId}`}
                rows={2}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={
                  isClient
                    ? 'Write a client-visible update or reply… (Enter to send, Shift+Enter for newline)'
                    : 'Write a private note to your team… (Enter to send, Shift+Enter for newline)'
                }
                className={`min-h-[44px] flex-1 resize-none rounded-lg border bg-paper/45 px-3 py-2 text-[13px] text-ink placeholder:text-ink-subtle focus:bg-surface focus:outline-none ${
                  isClient
                    ? 'border-[#c4d0da] focus:border-[#2F4858]'
                    : 'border-border-strong focus:border-brand'
                }`}
              />
              <button
                type="button"
                disabled={!draft.trim()}
                onClick={handleSend}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3.5 py-2.5 text-xs font-semibold text-white shadow-xs transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
                  isClient
                    ? 'bg-[#2F4858] hover:bg-[#1E2E36]'
                    : 'bg-brand hover:bg-brand-hover'
                }`}
              >
                <Send className="h-3.5 w-3.5" aria-hidden="true" />
                {isClient ? 'Send to Client' : 'Send to Team'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
