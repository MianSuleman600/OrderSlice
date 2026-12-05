// lib/fcm.ts
// FCM push notification token registration and foreground message handling.

import { getMessaging, getToken, onMessage } from 'firebase/messaging';
import { app } from './firebase';
import apiClient from './apiClient';

const VAPID_KEY = process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY;

export async function requestNotificationPermission(): Promise<string | null> {
  if (!app || !VAPID_KEY) return null;
  if (!('Notification' in window)) return null;

  const permission = await Notification.requestPermission();
  if (permission !== 'granted') return null;

  try {
    const messaging = getMessaging(app);
    const token = await getToken(messaging, { vapidKey: VAPID_KEY });

    if (token) {
      await apiClient.post('/notifications/register-token', {
        token,
        platform: 'web',
      }, { baseURL: '/api/v1/customer' }).catch(() => {
        // Silently fail — token will be registered on next visit
      });
    }

    return token;
  } catch {
    return null;
  }
}

export async function unregisterToken(token: string): Promise<void> {
  try {
    await apiClient.delete('/notifications/unregister-token', {
      data: { token },
      baseURL: '/api/v1/customer',
    });
  } catch {
    // Silently fail
  }
}

export type ForegroundMessageHandler = (payload: {
  title: string;
  body: string;
  imageUrl?: string;
  deepLink?: string;
}) => void;

export function listenForForegroundMessages(
  onMessageReceived: ForegroundMessageHandler,
): () => void {
  if (!app) return () => {};

  const messaging = getMessaging(app);

  const unsubscribe = onMessage(messaging, (payload) => {
    const notif = payload.notification as Record<string, string> | undefined;
    onMessageReceived({
      title: payload.data?.title ?? notif?.title ?? '',
      body: payload.data?.body ?? notif?.body ?? '',
      imageUrl: payload.data?.imageUrl ?? notif?.imageUrl,
      deepLink: payload.data?.deepLink,
    });
  });

  return unsubscribe;
}
