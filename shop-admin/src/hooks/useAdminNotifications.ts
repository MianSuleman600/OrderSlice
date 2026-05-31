'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-hot-toast';
import { apiGet, apiPatch, extractApiError } from '@/lib/api';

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

export function useAdminNotifications(limit = 20, unreadOnly = false) {
  return useQuery<AdminNotification[]>({
    queryKey: ['admin-notifications', limit, unreadOnly],
    queryFn: () => apiGet<AdminNotification[]>('/notifications', { limit, unreadOnly }),
    staleTime: 15 * 1000,
    refetchInterval: 30 * 1000,
  });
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
