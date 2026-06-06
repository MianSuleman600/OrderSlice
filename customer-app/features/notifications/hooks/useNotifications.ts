'use client';

import { useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { notificationApi } from '../api/notificationApi';
import { useCustomer } from '@/features/auth/hooks/useCustomer';
import { connectSocket } from '@/lib/socketClient';

export function useNotifications(limit = 30) {
  const { isAuthenticated } = useCustomer();
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ['customer-notifications', limit],
    queryFn: () => notificationApi.getNotifications(limit),
    enabled: isAuthenticated,
  });

  // Real-time: listen for new notifications via socket
  useEffect(() => {
    if (!isAuthenticated) return;

    const socket = connectSocket();

    const handler = (data: { notification: import('../api/notificationApi').NotificationItem }) => {
      queryClient.invalidateQueries({ queryKey: ['customer-notifications'] });
      queryClient.invalidateQueries({ queryKey: ['customer-notifications-unread'] });
    };

    socket.on('notification:new', handler);
    return () => {
      socket.off('notification:new', handler);
    };
  }, [isAuthenticated, queryClient]);

  return query;
}

export function useUnreadCount() {
  const { isAuthenticated } = useCustomer();
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ['customer-notifications-unread'],
    queryFn: () => notificationApi.getUnreadCount(),
    enabled: isAuthenticated,
    refetchInterval: 30000,
  });

  // Real-time: refetch instantly when socket notification arrives
  useEffect(() => {
    if (!isAuthenticated) return;

    const socket = connectSocket();

    const handler = () => {
      queryClient.invalidateQueries({ queryKey: ['customer-notifications-unread'] });
    };

    socket.on('notification:new', handler);
    return () => {
      socket.off('notification:new', handler);
    };
  }, [isAuthenticated, queryClient]);

  return query;
}

export function useMarkAsRead() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => notificationApi.markAsRead(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['customer-notifications'] });
      queryClient.invalidateQueries({ queryKey: ['customer-notifications-unread'] });
    },
  });
}

export function useMarkAllAsRead() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => notificationApi.markAllAsRead(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['customer-notifications'] });
      queryClient.invalidateQueries({ queryKey: ['customer-notifications-unread'] });
    },
  });
}

export function useNotificationPreferences() {
  const { isAuthenticated } = useCustomer();

  return useQuery({
    queryKey: ['customer-notification-prefs'],
    queryFn: () => notificationApi.getPreferences(),
    enabled: isAuthenticated,
    staleTime: 60_000,
  });
}

export function useUpdateNotificationPreferences() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: Partial<import('../api/notificationApi').NotificationPreferences>) =>
      notificationApi.updatePreferences(data),
    onSuccess: (prefs) => {
      queryClient.setQueryData(['customer-notification-prefs'], prefs);
    },
  });
}
