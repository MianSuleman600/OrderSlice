'use client';

import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { useCustomer } from '@/features/auth/hooks/useCustomer';
import { notificationApi, type NotificationPreferences } from '../api/notificationApi';

export const notificationKey = (userId: string | undefined) => ['customer-notifications', userId] as const;
const unreadKey = (userId: string | undefined) => [...notificationKey(userId), 'unread-count'] as const;

export function useNotifications(limit = 5) {
  const { user } = useCustomer();
  return useQuery({
    queryKey: [...notificationKey(user?.id), 'preview', limit],
    queryFn: () => notificationApi.getNotifications(limit),
    enabled: Boolean(user?.id),
    staleTime: 30_000,
  });
}

export function useNotificationInbox(unread: boolean) {
  const { user } = useCustomer();
  return useInfiniteQuery({
    queryKey: [...notificationKey(user?.id), 'inbox', unread],
    enabled: Boolean(user?.id),
    initialPageParam: 0,
    queryFn: ({ pageParam, signal }) => notificationApi.getNotifications(30, pageParam, unread, signal),
    getNextPageParam: (lastPage, _pages, offset) => {
      const count = lastPage.notifications.length;
      return count > 0 && offset + count < lastPage.total ? offset + count : undefined;
    },
    staleTime: 30_000,
    refetchInterval: 60_000,
  });
}

export function useUnreadCount() {
  const { user } = useCustomer();
  return useQuery({
    queryKey: unreadKey(user?.id),
    queryFn: ({ signal }) => notificationApi.getUnreadCount(signal),
    enabled: Boolean(user?.id),
    staleTime: 30_000,
    refetchInterval: 60_000,
  });
}

const readsInProgress = new Map<string, Promise<void>>();

export function useMarkAsRead() {
  const { user } = useCustomer();
  const queryClient = useQueryClient();
  const customerKey = notificationKey(user?.id);
  return useMutation({
    mutationFn: (id: string) => {
      const key = JSON.stringify([user?.id, id]);
      const inProgress = readsInProgress.get(key);
      if (inProgress) return inProgress;
      const request = notificationApi.markAsRead(id).finally(() => readsInProgress.delete(key));
      readsInProgress.set(key, request);
      return request;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: customerKey }),
    onError: () => toast.error('Could not mark the notification as read. Try again.', { id: 'notification-read' }),
  });
}

export function useMarkAllAsRead() {
  const { user } = useCustomer();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => notificationApi.markAllAsRead(),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: notificationKey(user?.id) }),
    onError: () => toast.error('Could not mark notifications as read. Try again.', { id: 'notification-read-all' }),
  });
}

export function useNotificationPreferences() {
  const { user } = useCustomer();
  return useQuery({
    queryKey: [...notificationKey(user?.id), 'preferences'],
    queryFn: () => notificationApi.getPreferences(),
    enabled: Boolean(user?.id),
    staleTime: 60_000,
  });
}

export function useUpdateNotificationPreferences() {
  const { user } = useCustomer();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: Partial<NotificationPreferences>) => notificationApi.updatePreferences(data),
    onSuccess: prefs => queryClient.setQueryData([...notificationKey(user?.id), 'preferences'], prefs),
    onError: () => toast.error('Could not save notification preferences. Try again.', { id: 'notification-preferences' }),
  });
}
