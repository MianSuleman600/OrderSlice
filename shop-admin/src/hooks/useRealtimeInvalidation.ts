'use client';

import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { getSocket } from '@/lib/socket';

/**
 * Listens to Socket.IO events and invalidates React Query caches
 * so the dashboard reflects real-time changes without manual refresh.
 */
export function useRealtimeInvalidation() {
  const queryClient = useQueryClient();

  useEffect(() => {
    const socket = getSocket();

    const invalidate = (...keys: string[][]) => {
      keys.forEach((key) => queryClient.invalidateQueries({ queryKey: key }));
    };

    const handlers: Record<string, () => void> = {
      'order:created': () => invalidate(['orders'], ['overview'], ['admin-notifications']),
      'order:status_changed': () => invalidate(['orders'], ['overview']),
      'order:delivered': () => invalidate(['orders'], ['overview'], ['admin-finance']),
      'shop:settings_changed': () => invalidate(['shops'], ['overview']),
      'shop:status_changed': () => invalidate(['shops'], ['overview']),
      'notification:new': () => invalidate(['admin-notifications']),
      'alert:created': () => invalidate(['overview']),
      'alert:resolved': () => invalidate(['overview']),
      'support:new_ticket': () => invalidate(['admin-support']),
    };

    Object.entries(handlers).forEach(([event, handler]) => {
      socket.on(event, handler);
    });

    return () => {
      Object.entries(handlers).forEach(([event, handler]) => {
        socket.off(event, handler);
      });
    };
  }, [queryClient]);
}
