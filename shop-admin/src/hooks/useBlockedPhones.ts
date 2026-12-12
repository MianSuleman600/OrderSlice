'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-hot-toast';
import { apiDelete, apiGet, apiPost, extractApiError } from '@/lib/api';

export type BlockedPhone = {
  id: string;
  phone: string;
  reason: string | null;
  createdById: string | null;
  createdAt: string;
};

type BlockedPhonesResponse = {
  blockedPhones: BlockedPhone[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
};

export function useBlockedPhones(params?: { page?: number; limit?: number; search?: string }) {
  return useQuery<BlockedPhonesResponse>({
    queryKey: ['blocked-phones', params],
    queryFn: () => apiGet<BlockedPhonesResponse>('/blocked-phones', params as Record<string, unknown>),
    staleTime: 30 * 1000,
  });
}

export function useBlockPhone() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: { phone: string; reason?: string }) =>
      apiPost<BlockedPhone>('/blocked-phones', data),
    onSuccess: (data) => {
      toast.success(`${data.phone} blocked`);
      queryClient.invalidateQueries({ queryKey: ['blocked-phones'] });
    },
    onError: (error) => {
      toast.error(extractApiError(error));
    },
  });
}

export function useUnblockPhone() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => apiDelete<{ id: string; phone: string }>(`/blocked-phones/${id}`),
    onSuccess: (data) => {
      toast.success(`${data.phone} unblocked`);
      queryClient.invalidateQueries({ queryKey: ['blocked-phones'] });
    },
    onError: (error) => {
      toast.error(extractApiError(error));
    },
  });
}
