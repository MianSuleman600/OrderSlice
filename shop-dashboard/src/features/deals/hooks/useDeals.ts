'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { dealsService } from '@/src/features/deals/services/dealsService';
import { toast } from 'react-hot-toast';
import type { CreateDealData, UpdateDealData } from '@/src/features/deals/types';

export function useDeals() {
  return useQuery({
    queryKey: ['deals'],
    queryFn: () => dealsService.list(),
  });
}

export function useDeal(dealId: string) {
  return useQuery({
    queryKey: ['deals', dealId],
    queryFn: () => dealsService.getById(dealId),
    enabled: !!dealId,
  });
}

export function useCreateDeal() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateDealData) => dealsService.create(data),
    onSuccess: () => {
      toast.success('Deal created successfully');
      queryClient.invalidateQueries({ queryKey: ['deals'] });
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : 'Failed to create deal');
    },
  });
}

export function useUpdateDeal() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ dealId, data }: { dealId: string; data: UpdateDealData }) =>
      dealsService.update(dealId, data),
    onSuccess: () => {
      toast.success('Deal updated successfully');
      queryClient.invalidateQueries({ queryKey: ['deals'] });
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : 'Failed to update deal');
    },
  });
}

export function useDeleteDeal() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (dealId: string) => dealsService.delete(dealId),
    onSuccess: () => {
      toast.success('Deal deleted successfully');
      queryClient.invalidateQueries({ queryKey: ['deals'] });
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : 'Failed to delete deal');
    },
  });
}