// src/features/home/components/ui/Notifications.tsx
'use client';

import { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { BellIcon } from '@heroicons/react/24/outline';
import toast from 'react-hot-toast';
import { useShop } from '@/src/features/auth/hooks/useShop';
import { useLiveNotifications, type Notification } from '@/src/features/notifications/hooks/useLiveNotifications';
import { LoadingInline } from '@/components/ui/loading';

interface NotificationsProps {
  className?: string;
}

const statusLabel: Record<string, string> = {
  connecting: 'Connecting',
  live: 'Live',
  fallback: 'Live (fallback)',
  offline: 'Offline',
};

const formatTime = (iso: string) =>
  new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

function playNotificationTone(notifications: Notification[]) {
  if (typeof window === 'undefined' || notifications.length === 0) return;

  const AudioContextCtor = window.AudioContext || (window as typeof window & {
    webkitAudioContext?: typeof AudioContext;
  }).webkitAudioContext;

  if (!AudioContextCtor) return;

  const hasError = notifications.some((notification) => notification.type === 'error');
  const hasWarning = notifications.some((notification) => notification.type === 'warning');
  const orderCount = notifications.filter((notification) => notification.referenceType === 'order').length;

  const steps = hasError
    ? [220, 180, 160]
    : hasWarning
      ? [540, 420]
      : orderCount > 1
        ? [820, 980, 1120]
        : [880, 1080];

  try {
    const context = new AudioContextCtor();
    const now = context.currentTime;

    steps.forEach((frequency, index) => {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      const startAt = now + index * 0.11;
      const duration = hasError ? 0.16 : 0.12;

      oscillator.type = hasWarning || hasError ? 'triangle' : 'sine';
      oscillator.frequency.setValueAtTime(frequency, startAt);

      gain.gain.setValueAtTime(0.0001, startAt);
      gain.gain.exponentialRampToValueAtTime(0.12, startAt + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);

      oscillator.connect(gain);
      gain.connect(context.destination);
      oscillator.start(startAt);
      oscillator.stop(startAt + duration + 0.02);
    });

    const closeAt = now + steps.length * 0.14 + 0.1;
    window.setTimeout(() => {
      context.close().catch(() => undefined);
    }, Math.max(300, Math.ceil((closeAt - now) * 1000)));
  } catch {
    // Audio is best-effort only.
  }
}

export default function Notifications({ className = '' }: NotificationsProps) {
  const [isOpen, setIsOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const previousIdsRef = useRef<Set<string>>(new Set());
  const hasHydratedRef = useRef(false);
  const { shop } = useShop();
  const {
    notifications,
    unreadCount,
    isLoading,
    status,
    markAsRead,
    markAllAsRead,
  } = useLiveNotifications(shop?.id);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    const currentIds = new Set(notifications.map((notification) => notification.id));

    if (!hasHydratedRef.current) {
      hasHydratedRef.current = true;
      previousIdsRef.current = currentIds;
      return;
    }

    const freshNotifications = notifications.filter(
      (notification) => !previousIdsRef.current.has(notification.id)
    );
    previousIdsRef.current = currentIds;

    if (freshNotifications.length === 0) return;

    playNotificationTone(freshNotifications);

    if (freshNotifications.length === 1) {
      const notification = freshNotifications[0];
      const toastMessage = notification.referenceType === 'order'
        ? `${notification.title} ? tap the bell to open it`
        : notification.message;

      if (notification.type === 'error') {
        toast.error(toastMessage, { duration: 4500 });
      } else {
        toast.success(toastMessage, { duration: 3500 });
      }
      return;
    }

    const orderCount = freshNotifications.filter(
      (notification) => notification.referenceType === 'order'
    ).length;
    const inventoryCount = freshNotifications.filter(
      (notification) => notification.referenceType === 'inventory'
    ).length;

    const summaryParts = [
      orderCount > 0 ? `${orderCount} order${orderCount === 1 ? '' : 's'}` : null,
      inventoryCount > 0 ? `${inventoryCount} inventory alert${inventoryCount === 1 ? '' : 's'}` : null,
    ].filter(Boolean);

    toast.success(
      summaryParts.length > 0
        ? `${freshNotifications.length} new notifications: ${summaryParts.join(', ')}`
        : `${freshNotifications.length} new notifications received`,
      { duration: 4000 }
    );
  }, [notifications]);

  return (
    <div className={`relative ${className}`} ref={ref}>
      <button
        type="button"
        className="
          group relative rounded-full p-2.5 transition-all duration-200
          hover:bg-accent/60 focus:outline-none focus:ring-2 focus:ring-primary/30
        "
        onClick={() => setIsOpen(!isOpen)}
        aria-expanded={isOpen}
        aria-haspopup="true"
        aria-label={`Notifications${unreadCount > 0 ? `, ${unreadCount} unread` : ''}`}
      >
        <BellIcon
          className={`h-5 w-5 text-muted-foreground transition-colors ${
            isOpen || unreadCount > 0 ? 'text-foreground' : ''
          } group-hover:text-foreground`}
        />

        {unreadCount > 0 && (
          <span
            className="
              absolute -right-0.5 -top-0.5 flex h-5 w-5 items-center justify-center
              rounded-full bg-destructive text-[11px] font-bold
              text-white shadow-sm ring-2 ring-background
              dark:ring-background/90 dark:shadow-md
            "
          >
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 8, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.96 }}
            transition={{ duration: 0.15, ease: 'easeOut' }}
            className="
              absolute right-0 mt-3 w-80 origin-top-right rounded-xl
              border border-border bg-popover p-2 shadow-2xl
              focus:outline-none z-50
            "
          >
            <div className="flex items-center justify-between border-b border-border/40 px-4 py-3">
              <h3 className="font-semibold text-foreground">Notifications</h3>
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-muted-foreground">{statusLabel[status]}</span>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    className="text-[11px] font-semibold text-primary hover:underline"
                    onClick={() => markAllAsRead()}
                  >
                    Mark all read
                  </button>
                )}
              </div>
            </div>

            <div className="max-h-80 overflow-y-auto">
              {isLoading ? (
                <div className="p-4 text-center">
                  <LoadingInline label="Loading..." />
                </div>
              ) : notifications.length > 0 ? (
                <ul className="divide-y divide-border/30">
                  {notifications.map((notification) => (
                    <li key={notification.id}>
                      <button
                        type="button"
                        className="w-full px-4 py-3 text-left transition-colors hover:bg-accent/30"
                        onClick={() => {
                          if (!notification.readAt) {
                            markAsRead(notification.id).catch(() => undefined);
                          }

                          if (notification.referenceType === 'order' && notification.referenceId) {
                            router.push(`/dashboard/orders/${notification.referenceId}`);
                            setIsOpen(false);
                            return;
                          }

                          if (notification.referenceType === 'inventory') {
                            router.push('/dashboard/inventory');
                            setIsOpen(false);
                            return;
                          }

                          router.push('/dashboard/orders');
                          setIsOpen(false);
                        }}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-sm font-semibold text-foreground">
                            {notification.title}
                          </p>
                          {!notification.readAt && (
                            <span className="mt-1 h-2 w-2 rounded-full bg-primary shrink-0" />
                          )}
                        </div>
                        <p className="mt-1 text-xs text-muted-foreground line-clamp-2">
                          {notification.message}
                        </p>
                        <div className="mt-1 flex items-center justify-between">
                          <span className="text-[11px] uppercase tracking-wide text-muted-foreground">
                            {notification.type}
                          </span>
                          <span className="text-[11px] text-muted-foreground">
                            {formatTime(notification.createdAt)}
                          </span>
                        </div>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="py-8 text-center text-sm text-muted-foreground">
                  No new notifications
                </div>
              )}
            </div>

            <div className="border-t border-border/40 px-4 py-3">
              <Link
                href="/dashboard/orders"
                className="block text-center text-sm font-medium text-primary hover:underline"
                onClick={() => setIsOpen(false)}
              >
                Open orders
              </Link>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
