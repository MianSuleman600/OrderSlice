'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-hot-toast';
import { apiGet, apiPatch, extractApiError } from '@/lib/api';
import type { SupportHubData, SupportTicket, SupportStatus } from '@/types/api';

export type { SupportTicket, SupportStatus };

export function useAdminSupport() {
  return useQuery<SupportHubData>({
    queryKey: ['admin-support'],
    queryFn: () => apiGet<SupportHubData>('/support'),
    staleTime: 60 * 1000,
  });
}

export function useUpdateTicket() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ ticketId, status }: { ticketId: string; status: SupportStatus }) =>
      apiPatch<SupportTicket>(`/support/${ticketId}`, { status }),
    onSuccess: (_, { status }) => {
      toast.success(
        status === 'resolved'
          ? 'Ticket marked as resolved.'
          : `Ticket moved to ${status.replace('-', ' ')}.`,
      );
      queryClient.invalidateQueries({ queryKey: ['admin-support'] });
    },
    onError: (error) => {
      toast.error(extractApiError(error));
    },
  });
}
