'use client';

import { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import { Bell, CheckCheck, Inbox, Store, AlertTriangle, Info, CheckCircle2, XCircle } from 'lucide-react';
import { formatDistanceToNowStrict, parseISO } from 'date-fns';
import { Button } from '@/components/ui/button';
import { useAdminNotifications, useMarkNotificationRead, useMarkAllNotificationsRead } from '@/hooks/useAdminNotifications';
import type { AdminNotification } from '@/hooks/useAdminNotifications';

const TYPE_ICON: Record<string, { icon: React.ElementType; className: string }> = {
  success: { icon: CheckCircle2,    className: 'text-emerald-500' },
  error:   { icon: XCircle,         className: 'text-destructive' },
  warning: { icon: AlertTriangle,   className: 'text-amber-500' },
  info:    { icon: Info,            className: 'text-primary' },
};

function NotificationRow({ n, onRead }: { n: AdminNotification; onRead: () => void }) {
  const { icon: Icon, className } = TYPE_ICON[n.type] ?? TYPE_ICON.info;

  return (
    <Link
      href={`/shops?search=${encodeURIComponent(n.shopName)}`}
      onClick={onRead}
      className={`flex items-start gap-3 px-4 py-3 border-b border-border/40 last:border-0 transition-colors hover:bg-accent/40 ${!n.readAt ? 'bg-primary/[0.03]' : ''}`}
    >
      <div className="mt-0.5 shrink-0">
        <Icon className={`h-4 w-4 ${className}`} />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <p className={`text-sm truncate ${!n.readAt ? 'font-semibold text-foreground' : 'font-medium text-foreground/80'}`}>
            {n.title}
          </p>
          {!n.readAt && <span className="h-1.5 w-1.5 rounded-full bg-primary shrink-0" />}
        </div>
        <p className="text-xs text-muted-foreground line-clamp-2 mt-0.5">{n.message}</p>
        <div className="flex items-center gap-1.5 mt-1">
          <Store className="h-3 w-3 text-muted-foreground/50" />
          <span className="text-[10px] text-muted-foreground truncate">{n.shopName}</span>
          <span className="text-[10px] text-muted-foreground/50 ml-auto shrink-0">
            {n.createdAt ? formatDistanceToNowStrict(parseISO(n.createdAt), { addSuffix: true }) : ''}
          </span>
        </div>
      </div>
    </Link>
  );
}

export default function NotificationBell() {
  const [open, setOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const { data: notifications, isLoading, dataUpdatedAt } = useAdminNotifications(15, true);
  const markRead = useMarkNotificationRead();
  const markAllRead = useMarkAllNotificationsRead();

  const unreadCount = notifications?.filter((n) => !n.readAt).length ?? 0;

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  const lastUpdated = dataUpdatedAt
    ? new Date(dataUpdatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : null;

  return (
    <div className="relative" ref={dropdownRef}>
      <Button
        variant="ghost"
        size="icon"
        className="relative h-9 w-9 rounded-full"
        onClick={() => setOpen(!open)}
        aria-label={`Notifications${unreadCount > 0 ? `, ${unreadCount} unread` : ''}`}
      >
        <Bell className={`h-4 w-4 transition-colors ${open || unreadCount > 0 ? 'text-foreground' : 'text-muted-foreground'}`} />
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 h-4 w-4 rounded-full bg-destructive text-[10px] font-bold text-white flex items-center justify-center ring-2 ring-background">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </Button>

      {open && (
        <div className="absolute right-0 mt-2 w-96 rounded-2xl border border-border bg-popover shadow-2xl z-50 overflow-hidden">
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-border/60 bg-muted/20">
            <div>
              <p className="text-sm font-bold text-foreground">Shop Activity</p>
              {lastUpdated && (
                <p className="text-[10px] text-muted-foreground">Updated {lastUpdated}</p>
              )}
            </div>
            {unreadCount > 0 && (
              <Button
                variant="ghost"
                size="sm"
                className="h-7 text-xs gap-1 text-primary hover:text-primary hover:bg-primary/10"
                onClick={() => markAllRead.mutate()}
                disabled={markAllRead.isPending}
              >
                <CheckCheck className="h-3 w-3" />
                Mark all read
              </Button>
            )}
          </div>

          {/* List */}
          <div className="max-h-[420px] overflow-y-auto">
            {isLoading ? (
              <div className="p-4 space-y-3">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="flex gap-3 animate-pulse">
                    <div className="h-4 w-4 rounded-full bg-muted shrink-0 mt-0.5" />
                    <div className="flex-1 space-y-2">
                      <div className="h-3.5 w-3/4 rounded bg-muted" />
                      <div className="h-3 w-full rounded bg-muted/60" />
                      <div className="h-2.5 w-1/2 rounded bg-muted/40" />
                    </div>
                  </div>
                ))}
              </div>
            ) : notifications && notifications.length > 0 ? (
              notifications.slice(0, 15).map((n) => (
                <NotificationRow
                  key={n.id}
                  n={n}
                  onRead={() => { if (!n.readAt) markRead.mutate(n.id); setOpen(false); }}
                />
              ))
            ) : (
              <div className="py-12 text-center">
                <Inbox className="h-10 w-10 mx-auto text-muted-foreground/30 mb-3" />
                <p className="text-sm font-medium text-muted-foreground">All caught up</p>
                <p className="text-xs text-muted-foreground/60 mt-1">No shop activity to review</p>
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="border-t border-border/40 px-4 py-2.5 bg-muted/10">
            <Link
              href="/shops"
              className="block text-center text-xs font-medium text-primary hover:underline"
              onClick={() => setOpen(false)}
            >
              View all shops →
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
