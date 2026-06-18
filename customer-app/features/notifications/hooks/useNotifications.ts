'use client';

import { useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { notificationApi, type NotificationItem, type NotificationListResult } from '../api/notificationApi';
import { useCustomer } from '@/features/auth/hooks/useCustomer';
import { connectSocket } from '@/lib/socketClient';

export function useNotifications(limit = 30) {
  const { isAuthenticated } = useCustomer();
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ['customer-notifications', limit],
    queryFn: () => notificationApi.getNotifications(limit),
    enabled: isAuthenticated,
    staleTime: 30_000,
  });

  // Real-time: insert new notification directly into cache — no HTTP round-trip
  useEffect(() => {
    if (!isAuthenticated) return;

    const socket = connectSocket();

    const handler = (data: { notification: NotificationItem }) => {
      const incoming = data.notification;

      // Prepend into notification list cache
      queryClient.setQueryData<NotificationListResult>(
        ['customer-notifications', limit],
        (old) => {
          if (!old) return old;
          const alreadyExists = old.notifications.some((n) => n.id === incoming.id);
          if (alreadyExists) return old;
          return {
            ...old,
            notifications: [incoming, ...old.notifications].slice(0, limit),
            total: old.total + 1,
            unreadCount: old.unreadCount + 1,
          };
        },
      );

      // Keep unread-count query in sync
      queryClient.setQueryData<number>(['customer-notifications-unread'], (old = 0) => old + 1);
    };

    socket.on('notification:new', handler);
    return () => {
      socket.off('notification:new', handler);
    };
  }, [isAuthenticated, queryClient, limit]);

  return query;
}

export function useUnreadCount() {
  const { isAuthenticated } = useCustomer();
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ['customer-notifications-unread'],
    queryFn: () => notificationApi.getUnreadCount(),
    enabled: isAuthenticated,
    staleTime: 30_000,
    // No refetchInterval — socket keeps count current; fallback handled by staleTime on focus
  });

  // Real-time: increment counter directly on socket event
  useEffect(() => {
    if (!isAuthenticated) return;

    const socket = connectSocket();

    const handler = () => {
      queryClient.setQueryData<number>(
        ['customer-notifications-unread'],
        (old = 0) => old + 1,
      );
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
    onMutate: async (id) => {
      // Optimistic update
      queryClient.setQueryData<NotificationListResult>(
        ['customer-notifications', 30],
        (old) => {
          if (!old) return old;
          const notifications = old.notifications.map((n) =>
            n.id === id ? { ...n, readAt: new Date().toISOString() } : n
          );
          return {
            ...old,
            notifications,
            unreadCount: Math.max(0, old.unreadCount - 1),
          };
        },
      );
      queryClient.setQueryData<number>(
        ['customer-notifications-unread'],
        (old = 0) => Math.max(0, old - 1),
      );
    },
    onError: () => {
      queryClient.invalidateQueries({ queryKey: ['customer-notifications'] });
      queryClient.invalidateQueries({ queryKey: ['customer-notifications-unread'] });
    },
  });
}

export function useMarkAllAsRead() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => notificationApi.markAllAsRead(),
    onMutate: async () => {
      const now = new Date().toISOString();
      queryClient.setQueryData<NotificationListResult>(
        ['customer-notifications', 30],
        (old) => {
          if (!old) return old;
          return {
            ...old,
            notifications: old.notifications.map((n) => ({ ...n, readAt: n.readAt ?? now })),
            unreadCount: 0,
          };
        },
      );
      queryClient.setQueryData<number>(['customer-notifications-unread'], 0);
    },
    onError: () => {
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
