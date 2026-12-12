// features/notifications/api/notificationApi.ts

import apiClient from '@/lib/apiClient';

export type NotificationItem = {
  id: string;
  title: string;
  message: string;
  type: 'info' | 'success' | 'warning' | 'error';
  imageUrl: string | null;
  deepLink: string | null;
  readAt: string | null;
  createdAt: string;
  shopName: string | null;
  shopLogoUrl: string | null;
};

export type NotificationListResult = {
  notifications: NotificationItem[];
  total: number;
  unreadCount: number;
};

export const notificationApi = {
  getNotifications: async (limit = 30, offset = 0, unread = false, signal?: AbortSignal): Promise<NotificationListResult> => {
    const res = await apiClient.get<{ success: boolean; data: NotificationListResult }>(
      '/notifications', { params: { limit, offset, ...(unread && { unread }) }, signal, baseURL: '/api/v1/customer' },
    );
    return res.data.data;
  },

  getUnreadCount: async (signal?: AbortSignal): Promise<number> => {
    const res = await apiClient.get<{ success: boolean; data: { count: number } }>(
      '/notifications/unread-count', { signal, baseURL: '/api/v1/customer' },
    );
    return res.data.data.count;
  },

  markAsRead: async (id: string): Promise<void> => {
    await apiClient.patch(`/notifications/${id}/read`, {}, { baseURL: '/api/v1/customer' });
  },

  markAllAsRead: async (): Promise<void> => {
    await apiClient.patch('/notifications/read-all', {}, { baseURL: '/api/v1/customer' });
  },

  getPreferences: async (): Promise<NotificationPreferences> => {
    const res = await apiClient.get<{ success: boolean; data: NotificationPreferences }>(
      '/notifications/preferences', { baseURL: '/api/v1/customer' },
    );
    return res.data.data;
  },

  updatePreferences: async (data: Partial<NotificationPreferences>): Promise<NotificationPreferences> => {
    const res = await apiClient.patch<{ success: boolean; data: NotificationPreferences }>(
      '/notifications/preferences', data, { baseURL: '/api/v1/customer' },
    );
    return res.data.data;
  },
};

export type NotificationPreferences = {
  notifyOrderUpdates: boolean;
  notifyPromotions: boolean;
};
