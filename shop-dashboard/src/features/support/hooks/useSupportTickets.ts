'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useShop } from '@/src/features/auth/hooks/useShop';
import {
  supportService,
  type CreateSupportTicketPayload,
  type UpdateSupportTicketPayload,
} from '../services/supportService';
import type { SupportTicket } from '../types';

const STALE_TIME = 30 * 1000;

export interface UseSupportTicketsOptions {
  status?: string;
  priority?: string;
  category?: string;
  page?: number;
  limit?: number;
}

export function useSupportTickets(options?: UseSupportTicketsOptions) {
  const queryClient = useQueryClient();
  const { shop } = useShop();
  const shopId = shop?.id;

  const queryKey = ['support-tickets', shopId, options];

  const {
    data: ticketsData,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey,
    queryFn: async () => {
      if (!shopId) throw new Error('Shop ID is required');
      return supportService.listTickets(shopId, options);
    },
    enabled: !!shopId,
    staleTime: STALE_TIME,
  });

  const tickets = ticketsData?.tickets ?? [];
  const total = ticketsData?.total ?? 0;
  const page = ticketsData?.page ?? 1;
  const limit = ticketsData?.limit ?? 20;

  const createMutation = useMutation({
    mutationFn: async (payload: CreateSupportTicketPayload) => {
      if (!shopId) throw new Error('Shop ID is required');
      return supportService.createTicket(shopId, payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey });
      toast.success('Support ticket created successfully');
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to create ticket');
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ ticketId, payload }: { ticketId: string; payload: UpdateSupportTicketPayload }) => {
      if (!shopId) throw new Error('Shop ID is required');
      return supportService.updateTicket(shopId, ticketId, payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey });
      toast.success('Ticket updated successfully');
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to update ticket');
    },
  });

  const closeMutation = useMutation({
    mutationFn: async (ticketId: string) => {
      if (!shopId) throw new Error('Shop ID is required');
      return supportService.closeTicket(shopId, ticketId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey });
      toast.success('Ticket closed');
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to close ticket');
    },
  });

  const stats = {
    total,
    open: tickets.filter((t) => t.status === 'open').length,
    inProgress: tickets.filter((t) => t.status === 'in_progress').length,
    resolved: tickets.filter((t) => t.status === 'resolved').length,
    closed: tickets.filter((t) => t.status === 'closed').length,
    highPriority: tickets.filter((t) => t.priority === 'high').length,
  };

  return {
    tickets,
    isLoading,
    isError,
    error: error?.message,
    stats,
    pagination: { page, limit, total },
    createTicket: createMutation.mutate,
    createTicketAsync: createMutation.mutateAsync,
    isCreating: createMutation.isPending,
    updateTicket: updateMutation.mutate,
    updateTicketAsync: updateMutation.mutateAsync,
    isUpdating: updateMutation.isPending,
    closeTicket: closeMutation.mutate,
    closeTicketAsync: closeMutation.mutateAsync,
    isClosing: closeMutation.isPending,
    refetch,
  };
}
