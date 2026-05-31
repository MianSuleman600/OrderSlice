'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-hot-toast';
import { apiPost, extractApiError } from '@/lib/api';

export function useBulkShopAction() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ shopIds, action }: { shopIds: string[]; action: string }) => {
      return apiPost<{ affectedCount: number; action: string }>('/shops/bulk-action', { shopIds, action });
    },
    onSuccess: (data) => {
      toast.success(`Bulk ${data.action} completed for ${data.affectedCount} shop(s)`);
      queryClient.invalidateQueries({ queryKey: ['shops'] });
      queryClient.invalidateQueries({ queryKey: ['overview'] });
    },
    onError: (error) => {
      toast.error(extractApiError(error));
    },
  });
}
