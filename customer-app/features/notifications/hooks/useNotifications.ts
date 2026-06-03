// features/notifications/hooks/useNotifications.ts

'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { notificationApi } from '../api/notificationApi';
import { useCustomer } from '@/features/auth/hooks/useCustomer';

export function useNotifications(limit = 30) {
  const { isAuthenticated } = useCustomer();

  return useQuery({
    queryKey: ['customer-notifications', limit],
    queryFn: () => notificationApi.getNotifications(limit),
    enabled: isAuthenticated,
  });
}

export function useUnreadCount() {
  const { isAuthenticated } = useCustomer();

  return useQuery({
    queryKey: ['customer-notifications-unread'],
    queryFn: () => notificationApi.getUnreadCount(),
    enabled: isAuthenticated,
    refetchInterval: 30000,
  });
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
