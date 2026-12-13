import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { authService } from '@/features/auth/services/authService';
import { ADMIN_SESSION_QUERY_KEY } from '@/hooks/useAdminAuth';

export function useAdminActivity() {
  const client = useQueryClient();
  useEffect(() => {
    let lastSent = 0;
    const reportActivity = (event: Event) => {
      if (!event.isTrusted || document.visibilityState !== 'visible' || Date.now() - lastSent < 60_000) return;
      lastSent = Date.now();
      void authService.recordActivity().catch(() => client.invalidateQueries({ queryKey: ADMIN_SESSION_QUERY_KEY }));
    };
    const events = ['pointerdown', 'keydown', 'scroll'] as const;
    for (const name of events) window.addEventListener(name, reportActivity, { passive: true, capture: true });
    return () => {
      for (const name of events) window.removeEventListener(name, reportActivity, true);
    };
  }, [client]);
}
