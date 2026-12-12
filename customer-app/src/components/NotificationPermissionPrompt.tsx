// src/components/NotificationPermissionPrompt.tsx
// HCI-optimized bottom sheet that asks the user to enable notifications.
// Appears after signup/login with a clear value proposition.
// Design principles:
//   - Fitts's Law: large tap targets, bottom-positioned for thumb reach
//   - Progressive disclosure: one option at a time, clear CTA
//   - Value-first: explains WHY before asking
//   - Privacy respect: easy to dismiss, never nags again

'use client';

import { useEffect, useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Bell, X } from 'lucide-react';
import { useCustomer } from '@/features/auth/hooks/useCustomer';
import { useNotificationContext } from '@/src/providers/NotificationProvider';
import toast from 'react-hot-toast';

const DISMISSED_KEY = 'os_notif_dismissed';

export function NotificationPermissionPrompt() {
  const { isAuthenticated } = useCustomer();
  const { permissionStatus, requestPermission, hasPrompted, setHasPrompted } = useNotificationContext();
  const [visible, setVisible] = useState(false);
  const [dismissed, setDismissed] = useState(() => {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem(DISMISSED_KEY) === 'true';
  });

  const persistDismissed = useCallback(() => {
    setDismissed(true);
    if (typeof window !== 'undefined') {
      localStorage.setItem(DISMISSED_KEY, 'true');
    }
  }, []);

  useEffect(() => {
    if (
      isAuthenticated &&
      permissionStatus === 'default' &&
      !hasPrompted &&
      !dismissed
    ) {
      const timer = setTimeout(() => setVisible(true), 3000);
      return () => clearTimeout(timer);
    }
    setVisible(false);
  }, [isAuthenticated, permissionStatus, hasPrompted, dismissed]);

  const handleAllow = async () => {
    setHasPrompted(true);
    setVisible(false);
    const granted = await requestPermission();
    if (granted) {
      toast.success('Browser notifications enabled. You can choose what to receive in Profile.');
    } else if ('Notification' in window && Notification.permission === 'granted') {
      toast.error('Could not enable browser notifications. Your in-app inbox is still available.');
    }
  };

  const handleDismiss = () => {
    setHasPrompted(true);
    persistDismissed();
    setVisible(false);
  };

  if (!visible) return null;

  return (
    <AnimatePresence>
      {visible && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-40 bg-black/20 backdrop-blur-sm"
            onClick={handleDismiss}
          />

          {/* Bottom Sheet */}
          <motion.div
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 25, stiffness: 300 }}
            className="fixed bottom-0 left-0 right-0 z-50 rounded-t-2xl border bg-card p-6 pb-8 shadow-2xl"
          >
            <button
              type="button"
              onClick={handleDismiss}
              className="absolute right-4 top-4 rounded-full p-1.5 text-muted-foreground transition-colors hover:bg-muted"
              aria-label="Dismiss"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10">
              <Bell className="h-7 w-7 text-primary" />
            </div>

            <h2 className="mb-1 text-center text-lg font-bold">Stay in the loop</h2>
            <p className="mb-6 text-center text-sm text-muted-foreground">
              Get notified when your order status changes, new deals drop, and your favorite shops have updates.
            </p>

            <div className="space-y-3">
              <button
                type="button"
                onClick={handleAllow}
                className="w-full rounded-xl bg-primary py-3.5 text-center text-sm font-semibold text-primary-foreground shadow-lg transition-all active:scale-[0.98]"
              >
                Enable Notifications
              </button>
              <button
                type="button"
                onClick={handleDismiss}
                className="w-full rounded-xl py-3 text-center text-sm font-medium text-muted-foreground transition-colors hover:bg-muted"
              >
                Not now
              </button>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
