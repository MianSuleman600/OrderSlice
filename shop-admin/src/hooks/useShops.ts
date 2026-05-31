'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-hot-toast';
import { apiGet, apiPatch, extractApiError } from '@/lib/api';
import type { Shop } from '@/types/shops';

type ShopsResponse = {
  shops: Shop[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
};

export function useShops(params?: { page?: number; limit?: number; search?: string; status?: string; sortBy?: string; sortOrder?: string }) {
  return useQuery<ShopsResponse>({
    queryKey: ['shops', params],
    queryFn: () => apiGet<ShopsResponse>('/shops', params as Record<string, unknown>),
    staleTime: 60 * 1000,
  });
}

export function useUpdateShopStatus() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ shopId, status }: { shopId: string; status: string }) => {
      await apiPatch(`/shops/${shopId}`, { status });
    },
    onSuccess: (_, { status }) => {
      const action = status === 'active' ? 'activated' : status === 'suspended' ? 'suspended' : 'closed';
      toast.success(`Shop ${action} successfully`);
      queryClient.invalidateQueries({ queryKey: ['shops'] });
      queryClient.invalidateQueries({ queryKey: ['overview'] });
    },
    onError: (error) => {
      toast.error(extractApiError(error));
    },
  });
}

export function useUpdateShopOrderIntake() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ shopId, isAcceptingOrders }: { shopId: string; isAcceptingOrders: boolean }) => {
      await apiPatch(`/shops/${shopId}/settings`, { isAcceptingOrders });
    },
    onSuccess: (_, { isAcceptingOrders }) => {
      toast.success(isAcceptingOrders ? 'Shop reopened for online orders' : 'Shop online orders paused');
      queryClient.invalidateQueries({ queryKey: ['shops'] });
      queryClient.invalidateQueries({ queryKey: ['overview'] });
    },
    onError: (error) => {
      toast.error(extractApiError(error));
    },
  });
}