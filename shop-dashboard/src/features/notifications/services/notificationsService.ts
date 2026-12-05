import apiClient from '@/lib/apiClient';

export type NotificationType = 'info' | 'success' | 'warning' | 'error';

export interface Notification {
  id: string;
  shopId: string;
  type: NotificationType;
  title: string;
  message: string;
  actionUrl?: string;
  actionLabel?: string;
  read: boolean;
  createdAt: string;
  expiresAt?: string;
}

export interface NotificationPreferences {
  email: boolean;
  sms: boolean;
  push: boolean;
  inApp: boolean;
  doNotDisturb: {
    enabled: boolean;
    startTime: string;
    endTime: string;
  };
}

const unwrapData = <T,>(response: any): T => {
  if (response?.data?.data) return response.data.data;
  if (response?.data) return response.data;
  return response;
};

export const notificationsService = {
  async getUnreadNotifications(shopId: string): Promise<Notification[]> {
    try {
      const response = await apiClient.get<any>('/notifications', {
        params: { unreadOnly: true, unreadFirst: true, limit: 30 },
      });
      return unwrapData<Notification[]>(response.data) ?? [];
    } catch (error) {
      console.error('Failed to fetch unread notifications:', error);
      return [];
    }
  },

  async getNotificationHistory(
    shopId: string,
    options?: {
      limit?: number;
      offset?: number;
      type?: NotificationType;
      read?: boolean;
    }
  ): Promise<{ notifications: Notification[]; total: number }> {
    try {
      const params = new URLSearchParams();
      if (options?.limit) params.append('limit', String(options.limit));
      if (options?.offset) params.append('offset', String(options.offset));
      if (options?.type) params.append('type', options.type);
      if (options?.read !== undefined) params.append('read', String(options.read));

      const response = await apiClient.get<any>(`/notifications?${params.toString()}`);
      return unwrapData<{ notifications: Notification[]; total: number }>(response.data);
    } catch (error) {
      console.error('Failed to fetch notification history:', error);
      return { notifications: [], total: 0 };
    }
  },

  async markAsRead(notificationId: string): Promise<void> {
    try {
      await apiClient.patch(`/notifications/${notificationId}/read`);
    } catch (error) {
      console.error('Failed to mark notification as read:', error);
      throw error;
    }
  },

  async markAllAsRead(shopId: string): Promise<{ marked: number }> {
    try {
      const response = await apiClient.patch('/notifications/read-all');
      return unwrapData<{ marked: number }>(response.data);
    } catch (error) {
      console.error('Failed to mark all as read:', error);
      throw error;
    }
  },

  async deleteNotification(notificationId: string): Promise<void> {
    try {
      await apiClient.delete(`/notifications/${notificationId}`);
    } catch (error) {
      console.error('Failed to delete notification:', error);
      throw error;
    }
  },

  async getPreferences(shopId: string): Promise<NotificationPreferences> {
    try {
      const response = await apiClient.get<any>('/notifications/preferences');
      return unwrapData<NotificationPreferences>(response.data);
    } catch (error) {
      console.error('Failed to fetch notification preferences:', error);
      throw error;
    }
  },

  async sendToCustomers(data: {
    title: string;
    message: string;
    imageAssetId?: string;
    deepLink?: string;
  }): Promise<{ sent: number; totalCustomers: number; failed: number }> {
    try {
      const response = await apiClient.post('/notifications/send-to-customers', data);
      return response.data?.data ?? { sent: 0, totalCustomers: 0, failed: 0 };
    } catch (error) {
      console.error('Failed to send notification to customers:', error);
      throw error;
    }
  },

  async updatePreferences(
    shopId: string,
    preferences: Partial<NotificationPreferences>
  ): Promise<NotificationPreferences> {
    try {
      const response = await apiClient.patch<any>('/notifications/preferences', preferences);
      return unwrapData<NotificationPreferences>(response.data);
    } catch (error) {
      console.error('Failed to update notification preferences:', error);
      throw error;
    }
  },
};
