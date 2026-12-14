'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-hot-toast';
import { apiGet, apiPatch, extractApiError } from '@/lib/api';

export type SupportPriority = 'low' | 'medium' | 'high';
export type SupportStatus = 'open' | 'in_progress' | 'resolved' | 'closed';

export type SupportTicket = {
  id: string;
  subject: string;
  message: string;
  shopName: string;
  sentBy: string;
  category: string;
  priority: SupportPriority;
  status: SupportStatus;
  createdAt: string;
  updatedAt: string;
  resolvedAt: string | null;
};

export type SupportHubData = {
  stats: {
    open: number;
    inReview: number;
    critical: number;
    resolved: number;
  };
  tickets: SupportTicket[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
};

export function useAdminSupport(page = 1) {
  return useQuery<SupportHubData>({
    queryKey: ['admin-support', page],
    queryFn: () => apiGet<SupportHubData>(`/support?page=${page}`),
    staleTime: 60 * 1000,
  });
}

const STATUS_LABELS: Record<SupportStatus, string> = {
  open: 'open',
  in_progress: 'in progress',
  resolved: 'resolved',
  closed: 'closed',
};

export function useUpdateTicket() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ ticketId, status }: { ticketId: string; status: SupportStatus }) =>
      apiPatch<SupportTicket>(`/support/${ticketId}`, { status }),
    onSuccess: (_, { status }) => {
      toast.success(
        status === 'resolved'
          ? 'Ticket marked as resolved.'
          : `Ticket moved to ${STATUS_LABELS[status]}.`,
      );
      queryClient.invalidateQueries({ queryKey: ['admin-support'] });
    },
    onError: (error) => {
      toast.error(extractApiError(error));
    },
  });
}
