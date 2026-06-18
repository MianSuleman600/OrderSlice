import apiClient from '@/lib/apiClient';

export interface ActivityEvent {
  id: string;
  type: 'order' | 'auth' | 'menu' | 'settings';
  action: string;
  label: string;
  metadata?: Record<string, unknown>;
  createdAt: string;
}

export const activityService = {
  getActivityLog: async (limit = 30): Promise<ActivityEvent[]> => {
    const res = await apiClient.get<{ data: ActivityEvent[] }>('/shop/activity', {
      params: { limit },
    });
    return res.data.data ?? [];
  },
};
