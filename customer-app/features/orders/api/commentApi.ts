import apiClient from '@/lib/apiClient';

export interface OrderComment {
  id: string;
  shopId: string;
  orderId: string;
  authorType: 'shop' | 'customer';
  authorName: string | null;
  message: string;
  createdAt: string;
}

export const commentApi = {
  getComments: async (orderId: string): Promise<OrderComment[]> => {
    const res = await apiClient.get<{ success: boolean; data: OrderComment[] }>(
      `/orders/${orderId}/comments`
    );
    return res.data.data;
  },

  addComment: async (orderId: string, message: string): Promise<OrderComment> => {
    const res = await apiClient.post<{ success: boolean; data: OrderComment }>(
      `/orders/${orderId}/comments`,
      { message }
    );
    return res.data.data;
  },
};
