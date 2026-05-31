import apiClient from '@/lib/apiClient';

export const adminNotificationService = {
  async broadcast(data: {
    target: 'customers' | 'owners' | 'all';
    title: string;
    message: string;
    imageUrl?: string;
    deepLink?: string;
  }) {
    const response = await apiClient.post('/admin/notifications/broadcast', data);
    return response.data?.data ?? {};
  },
};
