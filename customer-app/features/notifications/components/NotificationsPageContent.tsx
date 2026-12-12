// features/notifications/components/NotificationsPageContent.tsx
// Notification center — full-page list of all customer notifications.
// HCI principles:
//   - Scanning: clear visual hierarchy (unread = bold + dot, read = muted)
//   - Fitts's Law: large touch targets for each notification row
//   - Feedback: mark-as-read happens on tap, with visual feedback
//   - Consistency: uses same design language as the rest of the app

'use client';

import { AppImage } from '@/src/components/media/AppImage';

import { useState } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import { Bell, CheckCheck, ChevronRight, Clock, Store } from 'lucide-react';
import { useNotificationInbox, useUnreadCount, useMarkAsRead, useMarkAllAsRead } from '../hooks/useNotifications';
import { notificationPath } from '../lib/notificationPath';
import { useCustomer } from '@/features/auth/hooks/useCustomer';
import { formatDistanceToNow } from 'date-fns';
import EmptyState from '@/src/components/EmptyState';
import type { NotificationItem } from '../api/notificationApi';

function NotificationRow({ item }: { item: NotificationItem }) {
  const markAsRead = useMarkAsRead();
  const isUnread = !item.readAt;

  const handleClick = () => {
    if (isUnread) {
      markAsRead.mutate(item.id);
    }
  };

  const timeAgo = (() => {
    try {
      return formatDistanceToNow(new Date(item.createdAt), { addSuffix: true });
    } catch {
      return '';
    }
  })();

  const path = notificationPath(item.deepLink);
  const className = `flex w-full items-start gap-3 rounded-xl border p-4 text-left transition-all active:scale-[0.99] ${
    isUnread ? 'border-primary/20 bg-primary/[0.03]' : 'border-transparent bg-card/50'
  }`;
  const content = (
    <>
      {/* Unread indicator */}
      {isUnread && (
        <span className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-primary" />
      )}
      {!isUnread && <span className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-transparent" />}

      {/* Icon */}
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-muted">
        {item.shopLogoUrl ? (
          <div className="w-8 overflow-hidden rounded-lg"><AppImage image={item.shopLogoUrl} alt="" sizes="32px" aspectRatio="1/1" fallback="shop" /></div>
        ) : (
          <Store className="h-5 w-5 text-muted-foreground" />
        )}
      </div>

      {/* Content */}
      <div className="min-w-0 flex-1">
        <p className={`text-sm ${isUnread ? 'font-semibold' : 'font-medium text-muted-foreground'}`}>
          {item.title}
        </p>
        <p className={`mt-0.5 text-xs leading-relaxed ${
          isUnread ? 'text-foreground/80' : 'text-muted-foreground/70'
        }`}>
          {item.message}
        </p>
        <div className="mt-1.5 flex items-center gap-3">
          {item.shopName && (
            <span className="flex items-center gap-1 text-[11px] text-muted-foreground/60">
              <Store className="h-3 w-3" />
              {item.shopName}
            </span>
          )}
          <span className="flex items-center gap-1 text-[11px] text-muted-foreground/60">
            <Clock className="h-3 w-3" />
            {timeAgo}
          </span>
        </div>
      </div>

      {path && <ChevronRight aria-hidden="true" className="mt-1 h-4 w-4 shrink-0 text-muted-foreground/40" />}
    </>
  );

  if (path) return <Link href={path} onClick={handleClick} className={className}>{content}</Link>;
  if (!isUnread) return <div className={className}>{content}</div>;
  return <button type="button" disabled={markAsRead.isPending} onClick={handleClick} className={className}>{content}</button>;
}

export function NotificationsPageContent() {
  const { isAuthenticated, isLoading: loadingCustomer } = useCustomer();
  const markAllAsRead = useMarkAllAsRead();
  const [filter, setFilter] = useState<'all' | 'unread'>('all');

  const inbox = useNotificationInbox(filter === 'unread');
  const { data: unreadCount = inbox.data?.pages[0]?.unreadCount ?? 0 } = useUnreadCount();
  const filtered = Array.from(new Map(inbox.data?.pages.flatMap(page => page.notifications.map(item => [item.id, item] as const))).values());
  const isLoading = loadingCustomer || inbox.isLoading;
  const failed = inbox.isError && !inbox.data;

  if (!loadingCustomer && !isAuthenticated) {
    return (
      <div className="flex flex-col items-center justify-center py-20">
        <Bell className="mb-4 h-12 w-12 text-muted-foreground/40" />
        <p className="text-sm text-muted-foreground">Sign in to see your notifications</p>
        <Link href="/login?next=/notifications" className="mt-3 text-sm font-semibold text-primary underline">Sign in</Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-lg px-4 py-6">
      {/* Header */}
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold">Notifications</h1>
          {unreadCount > 0 && (
            <p className="text-sm text-muted-foreground">{unreadCount} unread</p>
          )}
        </div>
        {unreadCount > 0 && (
          <button
            type="button"
            onClick={() => markAllAsRead.mutate()}
            disabled={markAllAsRead.isPending}
            className="flex items-center gap-1.5 rounded-xl bg-muted px-3 py-2 text-xs font-medium transition-colors hover:bg-muted/80 disabled:opacity-50"
          >
            <CheckCheck className="h-4 w-4" />
            Mark all read
          </button>
        )}
      </div>

      {/* Filter tabs */}
      <div className="mb-4 flex gap-2">
        <button
          type="button"
          onClick={() => setFilter('all')}
          aria-pressed={filter === 'all'}
          className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
            filter === 'all' ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:bg-muted/80'
          }`}
        >
          All
        </button>
        <button
          type="button"
          onClick={() => setFilter('unread')}
          aria-pressed={filter === 'unread'}
          className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
            filter === 'unread' ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:bg-muted/80'
          }`}
        >
          Unread
          {unreadCount > 0 && (
            <span className="ml-1.5 rounded-full bg-background/20 px-1.5 text-[10px]">
              {unreadCount}
            </span>
          )}
        </button>
      </div>

      {/* Loading state */}
      {isLoading && (
        <div className="space-y-3" role="status" aria-label="Loading notifications">
          {[1, 2, 3].map((i) => (
            <div key={i} className="flex animate-pulse gap-3 rounded-xl border p-4">
              <div className="h-10 w-10 shrink-0 rounded-xl bg-muted" />
              <div className="flex-1 space-y-2">
                <div className="h-4 w-3/4 rounded bg-muted" />
                <div className="h-3 w-full rounded bg-muted/60" />
                <div className="h-3 w-1/3 rounded bg-muted/40" />
              </div>
              <div className="h-4 w-4 shrink-0 rounded bg-muted/40" />
            </div>
          ))}
        </div>
      )}

      {/* Empty state */}
      {failed && <div role="alert" className="rounded-xl border border-border p-4 text-sm">
        <p>Could not load notifications.</p>
        <button type="button" onClick={() => void inbox.refetch()} className="mt-2 font-semibold text-primary underline">Try again</button>
      </div>}
      {!isLoading && !failed && filtered.length === 0 && (
        <EmptyState
          icon={<Bell size={48} />}
          title={filter === 'unread' ? 'All caught up!' : 'No notifications yet'}
          description={filter === 'unread' ? 'You have no unread notifications.' : 'Notifications will appear here when you receive updates about your orders.'}
        />
      )}

      {/* Notification list */}
      <AnimatePresence mode="popLayout">
        <div className="space-y-2">
          {filtered.map((item) => (
            <motion.div
              key={item.id}
              layout
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, x: -20 }}
            >
              <NotificationRow item={item} />
            </motion.div>
          ))}
        </div>
      </AnimatePresence>
      {inbox.hasNextPage && (
        <button type="button" onClick={() => void inbox.fetchNextPage()} disabled={inbox.isFetching}
          className="mt-4 min-h-11 w-full rounded-lg border border-border px-4 text-sm font-semibold disabled:opacity-50">
          {inbox.isFetchingNextPage ? 'Loading older notifications…' : inbox.isFetchNextPageError ? 'Retry loading older notifications' : 'Load more notifications'}
        </button>
      )}
    </div>
  );
}
