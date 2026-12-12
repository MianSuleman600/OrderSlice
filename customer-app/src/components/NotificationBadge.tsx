'use client';

import { useRef, useState } from 'react';
import Link from 'next/link';
import { Bell, X, ChevronDown } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useUnreadCount, useMarkAsRead, useNotifications } from '@/features/notifications/hooks/useNotifications';
import { useCustomer } from '@/features/auth/hooks/useCustomer';
import { formatDistanceToNow } from 'date-fns';
import type { NotificationItem } from '@/features/notifications/api/notificationApi';
import { notificationPath } from '@/features/notifications/lib/notificationPath';

export function NotificationBadge() {
  const { data: unreadCount = 0 } = useUnreadCount();
  const { data: notificationData, isLoading, isError, refetch } = useNotifications(5);
  const notificationList = notificationData?.notifications ?? [];
  const markAsRead = useMarkAsRead();
  const { isAuthenticated } = useCustomer();
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const router = useRouter();

  if (!isAuthenticated) {
    return (
      <div className="relative flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted">
        <Bell className="h-5 w-5" />
        <span className="ml-2 text-xs">Sign in</span>
      </div>
    );
  }

  const handleNotificationClick = (notif: NotificationItem) => {
    if (!notif.readAt) {
      markAsRead.mutate(notif.id);
    }
    setOpen(false);
    const path = notificationPath(notif.deepLink);
    if (path) router.push(path);
    else trigger.current?.focus();
  };

  return (
    <div className="relative" onKeyDown={event => {
      if (event.key === 'Escape' && open) {
        event.stopPropagation();
        setOpen(false);
        trigger.current?.focus();
      }
    }}>
      <button
        ref={trigger}
        onClick={() => setOpen(!open)}
        className="relative flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
        aria-label="Notifications"
        aria-expanded={open}
      >
        <Bell className="h-4 w-4" />
        {unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 flex h-3 w-3 items-center justify-center rounded-full bg-destructive px-0.5 text-[9px] font-bold text-destructive-foreground">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-72 max-w-[calc(100vw-2rem)] origin-top-right rounded-2xl border border-border/60 bg-card shadow-lg z-50 py-1">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-border/40 px-4 py-3">
            <div>
              <p className="text-[13px] font-bold text-foreground">Notifications</p>
              {unreadCount > 0 && (
                <p className="text-[11px] text-muted-foreground">{unreadCount} unread</p>
              )}
            </div>
            <button
              onClick={() => { setOpen(false); trigger.current?.focus(); }}
              aria-label="Close notifications"
              className="rounded-full p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Content */}
          {isLoading ? (
            <div className="flex flex-col items-center justify-center py-4">
              <div className="h-4 w-4 rounded animate-pulse bg-muted/50" />
              <div className="mt-2 text-xs text-muted-foreground">Loading...</div>
            </div>
          ) : isError && !notificationData ? (
            <div role="alert" className="px-4 py-4 text-sm">
              <p>Could not load notifications.</p>
              <button type="button" className="mt-2 text-primary underline" onClick={() => void refetch()}>Try again</button>
            </div>
          ) : notificationList.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-6">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-muted">
                <Bell className="h-7 w-7 text-muted-foreground/50" />
              </div>
              <div className="mt-3 text-center text-xs text-muted-foreground">No notifications</div>
            </div>
          ) : (
            <>
              <div className="space-y-1 max-h-96 overflow-y-auto">
                {notificationList.map((notif) => (
                  <button
                    key={notif.id}
                    type="button"
                    onClick={() => handleNotificationClick(notif)}
                    className="flex w-full items-start gap-3 px-4 py-3 text-left rounded-sm border border-transparent hover:bg-muted transition-colors"
                  >
                    {/* Unread indicator */}
                    {!notif.readAt ? (
                      <div className="flex-shrink-0 h-2.5 w-2.5 rounded-full bg-primary mt-0.5" />
                    ) : (
                      <div className="flex-shrink-0 h-2.5 w-2.5 rounded-full bg-transparent mt-0.5" />
                    )}

                    {/* Content */}
                    <div className="min-w-0 flex-1">
                      <p className={`text-[13px] ${notif.readAt ? 'font-medium text-muted-foreground' : 'font-semibold text-foreground'}`}>
                        {notif.title}
                      </p>
                      <p className={`mt-0.5 text-xs leading-snug ${notif.readAt ? 'text-muted-foreground/70' : 'text-foreground/60'}`}>
                        {notif.message}
                      </p>
                      <div className="mt-1 flex items-center gap-2 text-[10px] text-muted-foreground/50">
                        {notif.shopName && <span>{notif.shopName}</span>}
                        <span>{formatDistanceToNow(new Date(notif.createdAt), { addSuffix: true })}</span>
                      </div>
                    </div>

                    <ChevronDown className="ml-auto h-4 w-4 shrink-0 text-muted-foreground/40" />
                  </button>
                ))}
              </div>

            </>
          )}
          <div className="border-t border-border/50 px-4 py-3 text-center">
            <Link href="/notifications" onClick={() => setOpen(false)} className="text-xs font-medium text-primary hover:underline">View all notifications</Link>
          </div>
        </div>
      )}
    </div>
  );
}
