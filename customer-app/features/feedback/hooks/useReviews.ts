import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { reviewApi } from '../api/reviewApi';

export function useMyReview(orderId: string) {
  return useQuery({
    queryKey: ['my-review', orderId],
    queryFn: () => reviewApi.getMyReview(orderId),
    enabled: !!orderId,
  });
}

export function useCreateReview() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: { orderId: string; rating: number; comment?: string }) =>
      reviewApi.createReview(data),
    onSuccess: (_data, variables) => {
      toast.success('Review submitted!');
      queryClient.invalidateQueries({ queryKey: ['my-review', variables.orderId] });
      queryClient.invalidateQueries({ queryKey: ['shop-reviews'] });
      queryClient.invalidateQueries({ queryKey: ['shop-rating-stats'] });
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to submit review.');
    },
  });
}

export function useShopReviews(shopId: string, page = 1) {
  return useQuery({
    queryKey: ['shop-reviews', shopId, page],
    queryFn: () => reviewApi.getShopReviews(shopId, page),
    enabled: !!shopId,
  });
}

export function useShopRatingStats(shopId: string) {
  return useQuery({
    queryKey: ['shop-rating-stats', shopId],
    queryFn: () => reviewApi.getShopRatingStats(shopId),
    enabled: !!shopId,
    staleTime: 1000 * 60 * 2,
  });
}
