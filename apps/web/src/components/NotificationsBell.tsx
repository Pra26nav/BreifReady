import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Bell,
  CalendarClock,
  CheckCheck,
  GitCompareArrows,
  MessageSquare,
} from 'lucide-react';
import {
  formatNotificationTime,
  getUnreadNotificationCount,
  type NotificationItem,
  type NotificationKind,
  type NotificationsState,
} from '../lib/notificationsStore';

interface NotificationsBellProps {
  state: NotificationsState;
  onSelectNotification: (item: NotificationItem) => void;
  onMarkAllRead: () => void;
}

function getKindMeta(kind: NotificationKind) {
  switch (kind) {
    case 'client_message':
      return {
        label: 'Client Message',
        icon: MessageSquare,
        badgeClass: 'bg-[#EBF2EE] text-[#1E4D36] border-[#B8D7C4]',
      };
    case 'reingest_flip':
      return {
        label: 'Re-Ingest Flip',
        icon: GitCompareArrows,
        badgeClass: 'bg-confirmed-bg text-confirmed border-confirmed-border/70',
      };
    case 'tbc_warning':
      return {
        label: 'TBC Warning',
        icon: AlertTriangle,
        badgeClass: 'bg-[#FEF3E6] text-[#B45309] border-[#E7C296]',
      };
    case 'milestone_reminder':
      return {
        label: 'Milestone',
        icon: CalendarClock,
        badgeClass: 'bg-[#EEF2F5] text-[#2F4858] border-[#C4D0DA]',
      };
  }
}

export function NotificationsBell({
  state,
  onSelectNotification,
  onMarkAllRead,
}: NotificationsBellProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const unreadCount = getUnreadNotificationCount(state);
  const readSet = new Set(state.readIds);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        type="button"
        data-testid="notifications-bell-btn"
        aria-label={
          unreadCount > 0
            ? `Notifications (${unreadCount} unread)`
            : 'Notifications'
        }
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen((v) => !v)}
        className={`relative flex h-9 w-9 items-center justify-center rounded-xl border bg-[#FAF8F4] text-[#2F4858] transition-colors hover:border-[#1E4D36] hover:text-[#1E4D36] ${
          open ? 'border-[#1E4D36] ring-2 ring-[#1E4D36]/15' : 'border-[#DFD9CE]'
        }`}
      >
        <Bell className="h-4 w-4" aria-hidden="true" />
        {unreadCount > 0 && (
          <span
            data-testid="notifications-unread-badge"
            className="absolute -top-1 -right-1 flex min-w-[18px] items-center justify-center rounded-full bg-[#B45309] px-1 font-mono text-[10px] font-bold leading-[18px] text-white shadow-xs ring-2 ring-[#FAF8F4]"
          >
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Project notifications"
          className="absolute top-11 right-0 z-50 w-[340px] max-w-[calc(100vw-1.5rem)] overflow-hidden rounded-2xl border border-[#DFD9CE] bg-[#FAF8F4] shadow-[0_14px_38px_rgba(30,46,54,0.14)] sm:w-[376px]"
        >
          <div className="flex items-center justify-between border-b border-[#DFD9CE] bg-[#F6F3EC] px-4 py-3">
            <div className="flex items-center gap-2">
              <h2 className="text-xs font-bold uppercase tracking-[0.08em] text-[#2F4858]">
                Notifications
              </h2>
              {unreadCount > 0 ? (
                <span className="rounded-full bg-[#B45309] px-2 py-0.5 font-mono text-[10px] font-semibold text-white">
                  {unreadCount} unread
                </span>
              ) : (
                <span className="rounded-full border border-[#DFD9CE] bg-white px-2 py-0.5 font-mono text-[10px] font-medium text-[#5A6566]">
                  All caught up
                </span>
              )}
            </div>

            <button
              type="button"
              disabled={unreadCount === 0}
              onClick={onMarkAllRead}
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold text-[#1E4D36] transition-colors hover:bg-[#EBF2EE] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Mark all as read
            </button>
          </div>

          <div className="max-h-[380px] divide-y divide-[#E7E2D8] overflow-y-auto">
            {state.items.length === 0 ? (
              <div className="px-4 py-8 text-center">
                <Bell
                  className="mx-auto mb-2 h-5 w-5 text-[#859091]"
                  aria-hidden="true"
                />
                <p className="text-xs font-medium text-[#2F4858]">
                  No project notifications yet
                </p>
                <p className="mt-1 text-[11px] text-[#5A6566]">
                  Client replies, Re-Ingest flips, and milestone reminders will
                  appear here.
                </p>
              </div>
            ) : (
              state.items.map((item) => {
                const isUnread = !readSet.has(item.id);
                const meta = getKindMeta(item.kind);
                const Icon = meta.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    data-testid={`notification-item-${item.id}`}
                    onClick={() => {
                      onSelectNotification(item);
                      setOpen(false);
                    }}
                    className={`group flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-[#F1EDE4] ${
                      isUnread ? 'bg-white' : 'bg-[#FAF8F4]'
                    }`}
                  >
                    <span
                      className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${meta.badgeClass}`}
                    >
                      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate font-mono text-[10px] font-semibold uppercase tracking-wide text-[#5A6566]">
                          {meta.label}
                        </span>
                        <span className="flex shrink-0 items-center gap-1.5 font-mono text-[10px] text-[#6d6a60]">
                          {isUnread && (
                            <span
                              className="h-1.5 w-1.5 rounded-full bg-[#B45309]"
                              aria-label="Unread"
                            />
                          )}
                          {formatNotificationTime(item.timestamp)}
                        </span>
                      </div>

                      <p
                        className={`mt-0.5 text-xs leading-snug ${
                          isUnread
                            ? 'font-semibold text-[#1E2E36]'
                            : 'font-medium text-[#3D4849]'
                        }`}
                      >
                        {item.title}
                      </p>

                      <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-[#5A6566]">
                        {item.detail}
                      </p>

                      <div className="mt-1.5 flex items-center justify-between gap-2">
                        <span className="truncate text-[10.5px] font-medium text-[#1E4D36]">
                          {item.projectName}
                        </span>
                        <span className="inline-flex shrink-0 items-center gap-0.5 font-mono text-[10px] font-semibold text-[#2F4858] opacity-75 group-hover:opacity-100">
                          Open
                          <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
