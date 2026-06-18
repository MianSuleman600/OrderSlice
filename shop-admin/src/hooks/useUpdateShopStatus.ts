'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-hot-toast';
import { apiPatch, extractApiError } from '@/lib/api';

type ShopStatus = 'active' | 'suspended' | 'closed';

export function useUpdateShopStatus(shopId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (status: ShopStatus) =>
      apiPatch<{ id: string; status: string }>(`/shops/${shopId}`, { status }),
    onSuccess: (data) => {
      const label = data.status === 'active' ? 'activated' : data.status === 'suspended' ? 'suspended' : 'closed';
      toast.success(`Shop ${label} successfully`);
      queryClient.invalidateQueries({ queryKey: ['shop', shopId] });
      queryClient.invalidateQueries({ queryKey: ['shops'] });
    },
    onError: (error) => {
      toast.error(extractApiError(error));
    },
  });
}

export function useUpdateShopOrderIntake(shopId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (isAcceptingOrders: boolean) =>
      apiPatch<{ id: string; isAcceptingOrders: boolean }>(`/shops/${shopId}/settings`, { isAcceptingOrders }),
    onSuccess: (data) => {
      toast.success(data.isAcceptingOrders ? 'Shop is now accepting orders' : 'Orders paused');
      queryClient.invalidateQueries({ queryKey: ['shop', shopId] });
      queryClient.invalidateQueries({ queryKey: ['shops'] });
    },
    onError: (error) => {
      toast.error(extractApiError(error));
    },
  });
}
