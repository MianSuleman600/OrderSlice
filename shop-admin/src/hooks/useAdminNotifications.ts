'use client';

import { useEffect, useRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-hot-toast';
import { apiGet, apiPatch, extractApiError } from '@/lib/api';
import { getSocket, connectSocket } from '@/lib/socket';

export type AdminNotification = {
  id: string;
  title: string;
  message: string;
  type: 'info' | 'warning' | 'error' | 'success';
  createdAt: string;
  readAt: string | null;
  shopId: string;
  shopName: string;
};

const FALLBACK_POLL_MS = 60_000; // only used when socket is offline

export function useAdminNotifications(limit = 20, unreadOnly = false) {
  const queryClient = useQueryClient();
  const socketLive = useRef(false);

  // Base query — initial fetch + fallback polling when socket is down
  const query = useQuery<AdminNotification[]>({
    queryKey: ['admin-notifications', limit, unreadOnly],
    queryFn: () => apiGet<AdminNotification[]>('/notifications', { limit, unreadOnly }),
    staleTime: 15_000,
    refetchInterval: () => (socketLive.current ? false : FALLBACK_POLL_MS),
  });

  // Socket: real-time push from backend `admin` room
  useEffect(() => {
    connectSocket();
    const socket = getSocket();

    const onConnect = () => {
      socketLive.current = true;
    };
    const onDisconnect = () => {
      socketLive.current = false;
    };
    const onNotification = () => {
      queryClient.invalidateQueries({ queryKey: ['admin-notifications'] });
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('notification:new', onNotification);

    if (socket.connected) socketLive.current = true;

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('notification:new', onNotification);
    };
  }, [queryClient]);

  return query;
}

export function useMarkNotificationRead() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (notificationId: string) => {
      return apiPatch(`/notifications/${notificationId}/read`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-notifications'] });
    },
    onError: (error) => {
      toast.error(extractApiError(error));
    },
  });
}

export function useMarkAllNotificationsRead() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      return apiPatch('/notifications/read-all');
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-notifications'] });
    },
    onError: (error) => {
      toast.error(extractApiError(error));
    },
  });
}
