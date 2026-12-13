'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-hot-toast';
import { apiGet, apiPost, apiPatch, apiDelete, extractApiError } from '@/lib/api';
import type { Lead, ConfirmInviteResponse, InviteResponse } from '@/types/leads';

export function useLeads(status?: string) {
  return useQuery<{ leads: Lead[]; pagination: { page: number; limit: number; total: number; totalPages: number } }>({
    queryKey: ['leads', status],
    queryFn: () =>
      apiGet<{ leads: Lead[]; pagination: { page: number; limit: number; total: number; totalPages: number } }>('/leads', status ? { status } : undefined),
    staleTime: 5 * 60 * 1000,
  });
}

export function useCreateLead() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: { name: string; shopName: string; phone: string; email: string; planId: string }) =>
      apiPost<Lead>('/leads', data),
    onSuccess: () => {
      toast.success('Lead created successfully');
      queryClient.invalidateQueries({ queryKey: ['leads'] });
    },
    onError: (error) => {
      toast.error(extractApiError(error));
    },
  });
}

export function useUpdateLead() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ leadId, data }: { leadId: string; data: Partial<Lead> }) =>
      apiPatch<Lead>(`/leads/${leadId}`, data),
    onSuccess: () => {
      toast.success('Lead updated successfully');
      queryClient.invalidateQueries({ queryKey: ['leads'] });
    },
    onError: (error) => {
      toast.error(extractApiError(error));
    },
  });
}

export function useDeleteLead() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (leadId: string) => apiDelete(`/leads/${leadId}`),
    onSuccess: () => {
      toast.success('Lead deleted successfully');
      queryClient.invalidateQueries({ queryKey: ['leads'] });
    },
    onError: (error) => {
      toast.error(extractApiError(error));
    },
  });
}

export function useCreateInvite() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (leadId: string) =>
      apiPost<InviteResponse>(
        `/leads/${leadId}/invites`,
        { expiresInDays: 1 },
      ),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['leads'] });
      queryClient.invalidateQueries({ queryKey: ['invites'] });
    },
    onError: (error) => {
      toast.error(extractApiError(error));
    },
  });
}

export function useResendInviteEmail() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (leadId: string) =>
      apiPost<InviteResponse>(
        `/leads/${leadId}/resend-invite`,
      ),
    onSuccess: (invite) => {
      if (invite.emailSent) toast.success('Invitation emailed');
      else toast('Email was unavailable. Use Copy Link to share the invitation.');
      queryClient.invalidateQueries({ queryKey: ['leads'] });
      queryClient.invalidateQueries({ queryKey: ['invites'] });
    },
    onError: (error) => {
      toast.error(extractApiError(error));
    },
  });
}

export function useConfirmLeadAndInvite() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      leadId,
      data,
    }: {
      leadId: string;
      data: {
        finalPlanId: string;
        finalAmount: number;
        billingInterval: string;
        negotiationNote?: string;
      };
    }) => apiPost<ConfirmInviteResponse>(`/leads/${leadId}/confirm-invite`, data),
    onSuccess: async (result) => {
      if (result.invite.emailSent) toast.success('Plan confirmed and invitation emailed');
      else toast('Plan confirmed. Email was unavailable. Use Copy Link to share the invitation.');
      try {
        await navigator.clipboard.writeText(result.invite.inviteUrl);
      } catch {
        // The invitation remains available from the lead and invitation lists.
      }
      queryClient.invalidateQueries({ queryKey: ['leads'] });
      queryClient.invalidateQueries({ queryKey: ['invites'] });
      return result;
    },
    onError: (error) => {
      toast.error(extractApiError(error));
    },
  });
}
