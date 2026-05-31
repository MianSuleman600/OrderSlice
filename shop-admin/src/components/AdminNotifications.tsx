'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import { BellIcon } from '@heroicons/react/24/outline';
import { formatDistanceToNowStrict, parseISO } from 'date-fns';
import { LoadingInline } from '@/components/ui/loading';
import { useAdminNotifications } from '@/hooks/useAdminNotifications';

interface AdminNotificationsProps {
  className?: string;
}

const formatTime = (iso: string) => {
  try {
    return formatDistanceToNowStrict(parseISO(iso), { addSuffix: true });
  } catch {
    return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
};

export default function AdminNotifications({ className = '' }: AdminNotificationsProps) {
  const [isOpen, setIsOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const { data: notifications = [], isLoading, isError } = useAdminNotifications();
  const unreadCount = notifications.filter((n) => !n.readAt).length;

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <div className={`relative ${className}`} ref={ref}>
      <button
        type="button"
        className="
          group relative rounded-full p-2.5 transition-all duration-200
          hover:bg-accent/60 focus:outline-none focus:ring-2 focus:ring-primary/30
        "
        onClick={() => setIsOpen((open) => !open)}
        aria-expanded={isOpen}
        aria-haspopup="true"
        aria-label={`Notifications${unreadCount > 0 ? `, ${unreadCount} active` : ''}`}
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
              <span className="text-[11px] text-muted-foreground">Admin ops</span>
            </div>

            <div className="max-h-80 overflow-y-auto">
              {isLoading ? (
                <div className="p-4 text-center">
                  <LoadingInline label="Loading..." />
                </div>
              ) : isError ? (
                <div className="py-8 text-center text-sm text-destructive">
                  Unable to load notifications
                </div>
              ) : notifications.length > 0 ? (
                <ul className="divide-y divide-border/30">
                  {notifications.map((notification) => (
                    <li key={notification.id}>
                      <div className="block w-full px-4 py-3 text-left">
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-sm font-semibold text-foreground">
                            {notification.title}
                          </p>
                          <span
                            className={`mt-1 h-2 w-2 rounded-full shrink-0 ${
                              notification.type === 'error'
                                ? 'bg-destructive'
                                : notification.type === 'warning'
                                  ? 'bg-amber-500'
                                  : notification.type === 'success'
                                    ? 'bg-emerald-500'
                                    : 'bg-primary'
                            }`}
                          />
                        </div>
                        <p className="mt-1 text-xs text-muted-foreground line-clamp-2">
                          {notification.message}
                        </p>
                        <div className="mt-1 flex items-center justify-between">
                          <span className="text-[11px] uppercase tracking-wide text-muted-foreground">
                            {notification.shopName}
                          </span>
                          <span className="text-[11px] text-muted-foreground">
                            {formatTime(notification.createdAt)}
                          </span>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="py-8 text-center text-sm text-muted-foreground">
                  No active notifications
                </div>
              )}
            </div>

            <div className="border-t border-border/40 px-4 py-3">
              <Link
                href="/orders"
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
