import { deleteToken, getMessaging, getToken, isSupported, onMessage } from 'firebase/messaging';
import { app } from './firebase';
import apiClient from './apiClient';

const VAPID_KEY = process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY;
const TOKEN_KEY = 'orderslice-notification-device-token';
let activeToken: string | null = null;
let generation = 0;
let registering: Promise<unknown> | undefined;
let provisioning: Promise<string | null> | undefined;

export async function supportsPushNotifications(): Promise<boolean> {
  return Boolean(app && VAPID_KEY && window.isSecureContext && 'Notification' in window && await isSupported().catch(() => false));
}

export async function registerPush(prompt = false): Promise<string | null> {
  // Do not defer the browser permission call past the click's user activation.
  if (!app || !VAPID_KEY || !('Notification' in window)) return null;
  const started = generation;
  const permission = prompt && Notification.permission === 'default'
    ? await Notification.requestPermission()
    : Notification.permission;
  if (permission !== 'granted' || started !== generation) return null;
  if (provisioning) return provisioning;

  const firebaseApp = app;
  const job = (async () => {
    if (!await supportsPushNotifications() || started !== generation) return null;
    const token = await getToken(getMessaging(firebaseApp), { vapidKey: VAPID_KEY });
    if (!token || started !== generation) return null;
    activeToken = token;
    try { localStorage.setItem(TOKEN_KEY, token); } catch { /* The token is also held in memory. */ }
    const request = apiClient.post('/notifications/register-token', { token, platform: 'web' }, { baseURL: '/api/v1/customer', timeout: 3500 });
    registering = request;
    try {
      await request;
      return started === generation ? token : null;
    } finally {
      if (registering === request) registering = undefined;
    }
  })().catch(() => null);
  provisioning = job;
  try {
    return await job;
  } finally {
    if (provisioning === job) provisioning = undefined;
  }
}

export async function detachPushFromSession(): Promise<void> {
  generation++;
  provisioning = undefined;
  let token = activeToken;
  try { token ??= localStorage.getItem(TOKEN_KEY); } catch { /* Storage may be disabled. */ }
  activeToken = null;
  await registering?.catch(() => {});
  try {
    if (token) await apiClient.delete('/notifications/unregister-token', { data: { token }, baseURL: '/api/v1/customer', timeout: 2500 });
  } catch {
    // Unsubscribe this browser as a fallback if the server cannot be reached.
    if (app && await supportsPushNotifications()) {
      const messaging = getMessaging(app);
      void deleteToken(messaging).catch(() => {});
    }
  } finally {
    try { localStorage.removeItem(TOKEN_KEY); } catch { /* Storage may be disabled. */ }
  }
}

export type ForegroundMessageHandler = (payload: {
  title: string;
  body: string;
  imageUrl?: string;
  deepLink?: string;
}) => void;

export function listenForForegroundMessages(onMessageReceived: ForegroundMessageHandler): () => void {
  if (!app) return () => {};
  return onMessage(getMessaging(app), payload => {
    if (!activeToken) return;
    onMessageReceived({
      title: payload.data?.title ?? payload.notification?.title ?? '',
      body: payload.data?.body ?? payload.notification?.body ?? '',
      imageUrl: payload.data?.imageUrl ?? payload.notification?.image,
      deepLink: payload.data?.deepLink,
    });
  });
}
