// src/providers/NotificationProvider.tsx
// Manages FCM token lifecycle, foreground message listening, and
// provides notification context to the app.

'use client';

import { AppImage } from '@/src/components/media/AppImage';

import { createContext, useContext, useEffect, useState, useCallback, type ReactNode } from 'react';
import { useCustomer } from '@/features/auth/hooks/useCustomer';
import { useQueryClient } from '@tanstack/react-query';
import {
  requestNotificationPermission,
  unregisterToken,
  listenForForegroundMessages,
} from '@/lib/fcm';
import toast from 'react-hot-toast';
import { useRouter } from 'next/navigation';

type NotificationContextValue = {
  permissionStatus: NotificationPermission | 'unsupported' | 'loading';
  requestPermission: () => Promise<boolean>;
  hasPrompted: boolean;
  setHasPrompted: (v: boolean) => void;
};

const NotificationContext = createContext<NotificationContextValue | null>(null);

export function useNotificationContext() {
  const ctx = useContext(NotificationContext);
  if (!ctx) throw new Error('useNotificationContext must be used within NotificationProvider');
  return ctx;
}

export function NotificationProvider({ children }: { children: ReactNode }) {
  const { isAuthenticated, user } = useCustomer();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [permissionStatus, setPermissionStatus] = useState<NotificationPermission | 'unsupported' | 'loading'>('loading');
  const [hasPrompted, setHasPromptedState] = useState(() => {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem('os_notif_prompted') === 'true';
  });
  const [fcmToken, setFcmToken] = useState<string | null>(null);

  const setHasPrompted = useCallback((v: boolean) => {
    setHasPromptedState(v);
    if (typeof window !== 'undefined') {
      localStorage.setItem('os_notif_prompted', String(v));
    }
  }, []);

  // Check initial permission status
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!('Notification' in window)) {
      setPermissionStatus('unsupported');
      return;
    }
    setPermissionStatus(Notification.permission);
  }, []);

  // Register token when user is authenticated
  useEffect(() => {
    if (!isAuthenticated || !user || permissionStatus !== 'granted') return;

    requestNotificationPermission().then((token) => {
      if (token) setFcmToken(token);
    });
  }, [isAuthenticated, user, permissionStatus]);

  // Unregister token on logout
  useEffect(() => {
    if (isAuthenticated) return;
    if (fcmToken) {
      unregisterToken(fcmToken);
      setFcmToken(null);
    }
  }, [isAuthenticated, fcmToken]);

  // Listen for foreground messages
  useEffect(() => {
    if (!fcmToken) return;

    const unsubscribe = listenForForegroundMessages((payload) => {
      toast.custom(
        (t) => (
          <button
            type="button"
            onClick={() => {
              if (payload.deepLink) {
                const path = payload.deepLink.startsWith('/') ? payload.deepLink : `/${payload.deepLink}`;
                router.push(path);
              }
              toast.dismiss(t.id);
            }}
            className="flex items-start gap-3 rounded-xl border bg-card p-4 shadow-lg backdrop-blur-xl transition-all hover:bg-accent"
          >
            {payload.imageUrl && (
              <div className="w-12 shrink-0 overflow-hidden rounded-lg">
                <AppImage image={payload.imageUrl} alt="" sizes="48px" aspectRatio="1/1" />
              </div>
            )}
            <div className="flex-1 text-left">
              <p className="text-sm font-semibold">{payload.title}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">{payload.body}</p>
            </div>
          </button>
        ),
        { duration: 6000 },
      );

      // Refetch notifications
      queryClient.invalidateQueries({ queryKey: ['customer-notifications'] });
      queryClient.invalidateQueries({ queryKey: ['customer-notifications-unread'] });
    });

    return unsubscribe;
  }, [fcmToken, router, queryClient]);

  const requestPermission = useCallback(async (): Promise<boolean> => {
    if (typeof window === 'undefined' || !('Notification' in window)) return false;

    const token = await requestNotificationPermission();
    if (token) {
      setFcmToken(token);
      setPermissionStatus('granted');
      return true;
    }
    setPermissionStatus('denied');
    return false;
  }, []);

  return (
    <NotificationContext.Provider
      value={{ permissionStatus, requestPermission, hasPrompted, setHasPrompted }}
    >
      {children}
    </NotificationContext.Provider>
  );
}
