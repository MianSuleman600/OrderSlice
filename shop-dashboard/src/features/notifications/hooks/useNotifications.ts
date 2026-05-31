'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useShop } from '@/src/features/auth/hooks/useShop';
import { notificationsService } from '../services/notificationsService';
import type {
  Notification,
  NotificationType,
  NotificationPreferences,
} from '../services/notificationsService';

const STALE_TIME = 30 * 1000;

export function useNotifications() {
  const { shop } = useShop();
  const shopId = shop?.id;

  const {
    data: notifications,
    isLoading,
    error,
    refetch,
  } = useQuery<Notification[]>({
    queryKey: ['notifications', shopId],
    queryFn: async () => {
      if (!shopId) return [];
      return notificationsService.getUnreadNotifications(shopId);
    },
    enabled: !!shopId,
    staleTime: STALE_TIME,
  });

  const queryClient = useQueryClient();

  const markReadMutation = useMutation({
    mutationFn: async (notificationId: string) => {
      return notificationsService.markAsRead(notificationId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications', shopId] });
      toast.success('Notification marked read');
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Unable to mark notification as read');
    },
  });

  const markAllMutation = useMutation({
    mutationFn: async () => {
      if (!shopId) throw new Error('Shop ID required');
      return notificationsService.markAllAsRead(shopId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications', shopId] });
      toast.success('All notifications marked read');
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Unable to mark all notifications read');
    },
  });

  return {
    notifications: notifications ?? [],
    isLoading,
    error: error?.message,
    refetch,
    markRead: markReadMutation.mutate,
    markAllRead: markAllMutation.mutate,
    isMarking: markReadMutation.isPending || markAllMutation.isPending,
  };
}

export function useNotificationHistory(options?: {
  limit?: number;
  offset?: number;
  type?: NotificationType;
  read?: boolean;
}) {
  const { shop } = useShop();
  const shopId = shop?.id;

  const {
    data,
    isLoading,
    error,
  } = useQuery({
    queryKey: ['notification-history', shopId, options],
    queryFn: async () => {
      if (!shopId) return { notifications: [], total: 0 };
      return notificationsService.getNotificationHistory(shopId, options);
    },
    enabled: !!shopId,
    staleTime: STALE_TIME,
  });

  return {
    notifications: data?.notifications ?? [],
    total: data?.total ?? 0,
    isLoading,
    error: error?.message,
  };
}

export function useNotificationPreferences() {
  const { shop } = useShop();
  const shopId = shop?.id;
  const queryClient = useQueryClient();

  const {
    data: preferences,
    isLoading,
    error,
  } = useQuery<NotificationPreferences>({
    queryKey: ['notification-preferences', shopId],
    queryFn: async () => {
      if (!shopId) throw new Error('Shop ID required');
      return notificationsService.getPreferences(shopId);
    },
    enabled: !!shopId,
    staleTime: STALE_TIME,
  });

  const updateMutation = useMutation({
    mutationFn: async (data: Partial<NotificationPreferences>) => {
      if (!shopId) throw new Error('Shop ID required');
      return notificationsService.updatePreferences(shopId, data);
    },
    onSuccess: (updated) => {
      queryClient.setQueryData(['notification-preferences', shopId], updated);
      toast.success('Notification preferences saved');
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Unable to save notification preferences');
    },
  });

  return {
    preferences,
    isLoading,
    error: error?.message,
    updatePreferences: updateMutation.mutate,
    updatePreferencesAsync: updateMutation.mutateAsync,
    isUpdating: updateMutation.isPending,
  };
}
