'use client';

import { useEffect, useRef } from 'react';
import { useShop } from '@/src/features/auth/hooks/useShop';
import {
  requestOwnerNotificationPermission,
  unregisterOwnerToken,
  listenForOwnerForegroundMessages,
} from '@/lib/fcm';
import toast from 'react-hot-toast';

export function useFcmRegistration() {
  const { shop } = useShop();
  const tokenRef = useRef<string | null>(null);

  useEffect(() => {
    if (!shop?.id) return;
    if (typeof window === 'undefined') return;

    let unsubscribeForeground: (() => void) | null = null;

    (async () => {
      const token = await requestOwnerNotificationPermission();
      if (!token) return;

      tokenRef.current = token;

      unsubscribeForeground = listenForOwnerForegroundMessages(({ title, body }) => {
        toast(body, { icon: '🔔', duration: 5000 });
        // title is shown in the notification bell via socket — no duplicate needed
        void title;
      });
    })();

    return () => {
      unsubscribeForeground?.();
    };
  }, [shop?.id]);

  // On unmount (logout / tab close), unregister the token
  useEffect(() => {
    return () => {
      if (tokenRef.current) {
        unregisterOwnerToken(tokenRef.current);
      }
    };
  }, []);
}
