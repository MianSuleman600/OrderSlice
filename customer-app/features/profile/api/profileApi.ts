import apiClient from '@/lib/apiClient';

export const profileApi = {
  update: async (data: { fullName?: string; phone?: string }): Promise<void> => {
    await apiClient.patch('/users/profile', data);
  },
};
