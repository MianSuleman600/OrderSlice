// src/components/NotificationBadge.tsx
// Notification dropdown — shows bell with badge and dropdown panel on click.

'use client';

import { useState } from 'react';
import { Bell, X, ChevronDown } from 'lucide-react';
import { useUnreadCount, useMarkAsRead, useNotifications } from '@/features/notifications/hooks/useNotifications';
import { useCustomer } from '@/features/auth/hooks/useCustomer';
import { formatDistanceToNow } from 'date-fns';
import type { NotificationItem } from '@/features/notifications/api/notificationApi';

export function NotificationBadge() {
  const { data: unreadCount = 0 } = useUnreadCount();
  const { data: notificationData, isLoading } = useNotifications(5); // Recent 5
  const notificationList = notificationData?.notifications ?? [];
  const markAsRead = useMarkAsRead();
  const { isAuthenticated } = useCustomer();
  const [open, setOpen] = useState(false);

  if (!isAuthenticated) {
    return (
      <div className="relative flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted">
        <Bell className="h-5 w-5" />
        <span className="ml-2 text-xs">Sign in</span>
      </div>
    );
  }

  const recentNotifications = notificationList.slice(0, 5);

  const handleMarkAsRead = (id: string) => {
    markAsRead.mutate(id);
  };

  return (
    <div className="relative">
      <button
        onClick={() => setOpen(!open)}
        className="relative flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
        aria-label="Notifications"
        aria-haspopup="true"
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
        <div className="absolute right-0 mt-2 w-56 origin-top-right rounded-2xl border border-border/60 bg-card shadow-lg z-50 py-1">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-border/40 px-4 py-3">
            <div>
              <p className="text-[13px] font-bold text-foreground">Notifications</p>
              {unreadCount > 0 && (
                <p className="text-[11px] text-muted-foreground">{unreadCount} unread</p>
              )}
            </div>
            <button
              onClick={() => setOpen(false)}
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
          ) : notificationList.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-6">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-muted">
                <Bell className="h-7 w-7 text-muted-foreground/50" />
              </div>
              <div className="mt-3 text-center text-xs text-muted-foreground">No notifications</div>
            </div>
          ) : (
            <>
              <div className="space-y-1">
                {notificationList.map((notif) => (
                  <div
                    key={notif.id}
                    onClick={() => {
                      handleMarkAsRead(notif.id);
                      setOpen(false);
                    }}
                    className="flex items-start gap-3 px-4 py-3 text-sm rounded-border border border-transparent hover:bg-muted"
                  >
                    {/* Unread indicator */}
                    {!notif.readAt && (
                      <div className="flex-shrink-0 h-2.5 w-2.5 rounded-full bg-primary mt-0.5" />
                    )}
                    {notif.readAt && (
                      <div className="flex-shrink-0 h-2.5 w-2.5 rounded-full bg-transparent mt-0.5" />
                    )}

                    {/* Content */}
                    <div className="min-w-0 flex-1">
                      <p className={`font-semibold ${notif.readAt ? 'text-muted-foreground' : 'text-foreground'}`}>
                        {notif.title}
                      </p>
                      <p className={`mt-0.5 text-xs leading-none ${notif.readAt ? 'text-muted-foreground/70' : 'text-foreground/60'}`}>
                        {notif.message}
                      </p>
                      {notif.shopName && (
                        <p className="mt-0.5 text-xs text-muted-foreground/50">
                          <span className="mr-1">•</span> {notif.shopName}
                        </p>
                      )}
                    </div>

                    <ChevronDown className="ml-auto h-4 w-4 text-muted-foreground/40" />
                  </div>
                ))}
              </div>

              {/* View all link */}
              <div className="px-4 py-3 text-center border-t border-border/50">
                <a
                  href="/notifications"
                  className="text-xs font-medium text-primary hover:underline"
                >
                  View all notifications
                </a>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
