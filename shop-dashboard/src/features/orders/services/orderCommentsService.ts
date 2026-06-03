import apiClient from '@/lib/apiClient';

/** Comment as returned by the backend OrderComment model. */
export interface OrderCommentDTO {
  id: string;
  shopId: string;
  orderId: string;
  authorType: 'shop' | 'customer';
  authorName: string | null;
  message: string;
  createdAt: string;
}

export interface AddOrderCommentInput {
  orderId: string;
  message: string;
}

const unwrap = <T>(payload: unknown): T => {
  if (payload && typeof payload === 'object' && 'data' in (payload as Record<string, unknown>)) {
    return (payload as { data: T }).data;
  }
  return payload as T;
};

export const orderCommentsService = {
  /**
   * List comments for a single order, or — when orderId is omitted — the most
   * recent comments across the whole shop.
   */
  async getComments(orderId?: string): Promise<OrderCommentDTO[]> {
    const response = await apiClient.get('/comments', {
      params: orderId ? { orderId } : undefined,
    });
    return unwrap<OrderCommentDTO[]>(response.data) ?? [];
  },

  /** Recent comments across the shop (used by the history view). */
  async getHistory(): Promise<OrderCommentDTO[]> {
    const response = await apiClient.get('/comments/history');
    return unwrap<OrderCommentDTO[]>(response.data) ?? [];
  },

  /** Create a shop-authored comment on an order. */
  async addComment(input: AddOrderCommentInput): Promise<OrderCommentDTO> {
    const response = await apiClient.post('/comments', input);
    return unwrap<OrderCommentDTO>(response.data);
  },
};
