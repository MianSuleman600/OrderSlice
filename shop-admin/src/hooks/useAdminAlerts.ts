'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-hot-toast';
import { apiPatch, extractApiError } from '@/lib/api';
import type { AlertActionResponse } from '@/types/api';

type AlertActionInput = {
  alertId: string;
};

export function useAcknowledgeAdminAlert() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ alertId }: AlertActionInput) => {
      return apiPatch<AlertActionResponse>(`/alerts/${alertId}/acknowledge`);
    },
    onSuccess: () => {
      toast.success('Alert acknowledged');
      queryClient.invalidateQueries({ queryKey: ['overview'] });
      queryClient.invalidateQueries({ queryKey: ['admin-alerts'] });
    },
    onError: (error) => {
      toast.error(extractApiError(error));
    },
  });
}

export function useResolveAdminAlert() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ alertId }: AlertActionInput) => {
      return apiPatch<AlertActionResponse>(`/alerts/${alertId}/resolve`);
    },
    onSuccess: () => {
      toast.success('Alert resolved');
      queryClient.invalidateQueries({ queryKey: ['overview'] });
      queryClient.invalidateQueries({ queryKey: ['admin-alerts'] });
    },
    onError: (error) => {
      toast.error(extractApiError(error));
    },
  });
}
