'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-hot-toast';
import { apiGet, apiDelete, extractApiError } from '@/lib/api';
import type { Invite } from '@/types/invites';

export function useInvites() {
  return useQuery<Invite[]>({
    queryKey: ['invites'],
    queryFn: () => apiGet<Invite[]>('/invites'),
    staleTime: 5 * 60 * 1000,
  });
}

export function useRevokeInvite() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (inviteId: string) => apiDelete(`/invites/${inviteId}`),
    onSuccess: () => {
      toast.success('Invite revoked successfully');
      queryClient.invalidateQueries({ queryKey: ['invites'] });
      queryClient.invalidateQueries({ queryKey: ['leads'] });
    },
    onError: (error) => {
      toast.error(extractApiError(error));
    },
  });
}
