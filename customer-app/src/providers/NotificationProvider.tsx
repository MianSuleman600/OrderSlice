'use client';

import { AppImage } from '@/src/components/media/AppImage';
import { createContext, useContext, useEffect, useState, useCallback, type ReactNode } from 'react';
import { useCustomer } from '@/features/auth/hooks/useCustomer';
import { useQueryClient } from '@tanstack/react-query';
import { registerPush, supportsPushNotifications, listenForForegroundMessages } from '@/lib/fcm';
import { connectSocket, disconnectSocket } from '@/lib/socketClient';
import { notificationKey } from '@/features/notifications/hooks/useNotifications';
import { notificationPath } from '@/features/notifications/lib/notificationPath';
import toast from 'react-hot-toast';
import { useRouter } from 'next/navigation';

type PermissionStatus = NotificationPermission | 'unsupported' | 'loading';
type NotificationContextValue = {
  permissionStatus: PermissionStatus;
  requestPermission: () => Promise<boolean>;
  hasPrompted: boolean;
  setHasPrompted: (value: boolean) => void;
};

const NotificationContext = createContext<NotificationContextValue | null>(null);
const PROMPT_KEY = 'os_notif_prompted';

export function useNotificationContext() {
  const context = useContext(NotificationContext);
  if (!context) throw new Error('useNotificationContext must be used within NotificationProvider');
  return context;
}

export function NotificationProvider({ children }: { children: ReactNode }) {
  const { user } = useCustomer();
  const userId = user?.id;
  const router = useRouter();
  const queryClient = useQueryClient();
  const [permissionStatus, setPermissionStatus] = useState<PermissionStatus>('loading');
  const [hasPrompted, setHasPromptedState] = useState(false);
  const [pushOwner, setPushOwner] = useState<string>();

  const setHasPrompted = useCallback((value: boolean) => {
    setHasPromptedState(value);
    try { localStorage.setItem(PROMPT_KEY, String(value)); } catch { /* Storage is optional. */ }
  }, []);

  useEffect(() => {
    let active = true;
    void supportsPushNotifications().then(supported => {
      if (!active) return;
      try { setHasPromptedState(localStorage.getItem(PROMPT_KEY) === 'true'); } catch { /* Storage is optional. */ }
      setPermissionStatus(supported ? Notification.permission : 'unsupported');
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!userId) return;
    const socket = connectSocket();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const syncInbox = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        // The server owns the count. Multiple inbox views share this listener.
        void queryClient.invalidateQueries({ queryKey: notificationKey(userId) });
      }, 80);
    };
    socket.on('notification:new', syncInbox);
    socket.on('connect', syncInbox);
    return () => {
      if (timer) clearTimeout(timer);
      socket.off('notification:new', syncInbox);
      socket.off('connect', syncInbox);
      disconnectSocket();
    };
  }, [userId, queryClient]);

  useEffect(() => {
    if (!userId || permissionStatus !== 'granted') return;
    let active = true;
    void registerPush().then(token => {
      if (active && token) setPushOwner(userId);
    });
    return () => { active = false; };
  }, [userId, permissionStatus]);

  useEffect(() => {
    if (!userId || pushOwner !== userId) return;
    const id = 'customer-foreground-notification';
    const unsubscribe = listenForForegroundMessages(payload => {
      const path = notificationPath(payload.deepLink) ?? '/notifications';
      toast.custom(t => (
        <button type="button" onClick={() => { router.push(path); toast.dismiss(t.id); }}
          className="flex items-start gap-3 rounded-xl border bg-card p-4 text-left shadow-lg">
          {payload.imageUrl && <div className="w-12 shrink-0 overflow-hidden rounded-lg">
            <AppImage image={payload.imageUrl} alt="" sizes="48px" aspectRatio="1/1" />
          </div>}
          <span className="flex-1">
            <strong className="block text-sm">{payload.title}</strong>
            <span className="text-xs text-muted-foreground">{payload.body}</span>
          </span>
        </button>
      ), { id, duration: 6000 });
      void queryClient.invalidateQueries({ queryKey: notificationKey(userId) });
    });
    return () => { unsubscribe(); toast.dismiss(id); };
  }, [userId, pushOwner, router, queryClient]);

  const requestPermission = useCallback(async () => {
    if (!userId || permissionStatus === 'unsupported' || permissionStatus === 'loading') return false;
    const token = await registerPush(true).catch(() => null);
    setPermissionStatus(Notification.permission);
    if (token) setPushOwner(userId);
    return Boolean(token);
  }, [userId, permissionStatus]);

  return (
    <NotificationContext.Provider value={{ permissionStatus, requestPermission, hasPrompted, setHasPrompted }}>
      {children}
    </NotificationContext.Provider>
  );
}
