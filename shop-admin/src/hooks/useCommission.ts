'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-hot-toast';
import { apiGet, apiPut, extractApiError } from '@/lib/api';
import type { CommissionData } from '@/types/api';

export function useCommission() {
  return useQuery<CommissionData>({
    queryKey: ['commission'],
    queryFn: () => apiGet<CommissionData>('/commission'),
    staleTime: 15 * 60 * 1000,
  });
}

export function useUpdateCommission() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (amount: number) => {
      await apiPut('/commission', { amount });
    },
    onSuccess: () => {
      toast.success('Commission rate updated');
      queryClient.invalidateQueries({ queryKey: ['commission'] });
    },
    onError: (error) => {
      toast.error(extractApiError(error));
    },
  });
}
