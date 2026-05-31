import apiClient from '@/lib/apiClient';

export type Review = {
  id: string;
  orderId: string;
  shopId: string;
  customerId: string;
  rating: number;
  comment: string | null;
  createdAt: string;
  updatedAt: string;
  customer?: {
    profile: { fullName: string | null; avatarUrl: string | null } | null;
  };
};

export type RatingStats = {
  average: number;
  total: number;
  distribution: Record<number, number>;
};

export const reviewApi = {
  createReview: (data: { orderId: string; rating: number; comment?: string }) =>
    apiClient.post<{ success: boolean; data: { review: Review } }>(`/reviews/${data.orderId}`, {
      rating: data.rating,
      comment: data.comment,
    }).then(r => r.data.data.review),

  getMyReview: (orderId: string) =>
    apiClient.get<{ success: boolean; data: { review: Review | null } }>(`/reviews/${orderId}`)
      .then(r => r.data.data.review),

  getShopReviews: (shopId: string, page = 1, limit = 10) =>
    apiClient.get<{ success: boolean; data: { reviews: Review[]; total: number } }>(
      `/api/v1/reviews/shop/${shopId}`, { params: { page, limit }, baseURL: '' }
    ).then(r => r.data.data),

  getShopRatingStats: (shopId: string) =>
    apiClient.get<{ success: boolean; data: { stats: RatingStats } }>(
      `/api/v1/reviews/shop/${shopId}/stats`, { baseURL: '' }
    ).then(r => r.data.data.stats),
};
