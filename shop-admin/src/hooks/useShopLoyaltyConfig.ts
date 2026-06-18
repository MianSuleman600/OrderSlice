'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiGet, apiPatch } from '@/lib/api';
import toast from 'react-hot-toast';

export interface LoyaltyConfig {
  enableLoyaltyProgram: boolean;
  pointsPerRupee: number;
  loyaltyMinOrderValue: number;
  pointsRedemptionThreshold: number;
  pointsRedemptionValue: number;
}

export function useShopLoyaltyConfig(shopId: string | null) {
  return useQuery<LoyaltyConfig>({
    queryKey: ['shop-loyalty-config', shopId],
    queryFn: () => apiGet<LoyaltyConfig>(`/shops/${shopId}/loyalty`),
    enabled: !!shopId,
  });
}

export function useUpdateShopLoyaltyConfig(shopId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: Partial<LoyaltyConfig>) =>
      apiPatch<LoyaltyConfig>(`/shops/${shopId}/loyalty`, data),
    onSuccess: (updated) => {
      queryClient.setQueryData(['shop-loyalty-config', shopId], updated);
      toast.success('Loyalty config updated');
    },
    onError: () => {
      toast.error('Failed to update loyalty config');
    },
  });
}
