'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { ordersService } from '../services/ordersService';
import type { OrderStatus, Order } from '../schemas/orderSchemas';
import { useRef, useCallback } from 'react';

interface UseOrderMutationOptions {
  onMutateStart?: () => void;
  onMutateSuccess?: (previousStatus: OrderStatus) => void;
  onMutateError?: (error: Error, previousStatus: OrderStatus) => void;
}

interface PendingMutation {
  orderId: string;
  targetStatus: OrderStatus;
  startTime: number;
  abortController: AbortController;
}

const MUTATION_TIMEOUT_MS = 30_000;
const DEBOUNCE_MS = 500;

export function useOrderMutation(options?: UseOrderMutationOptions) {
  const queryClient = useQueryClient();
  const pendingMutations = useRef<Map<string, PendingMutation>>(new Map());
  const lastMutationRef = useRef<{ orderId: string; status: OrderStatus; time: number } | null>(null);

  const mutation = useMutation({
    onMutate: async ({
      orderId,
      status,
    }: {
      orderId: string;
      status: OrderStatus;
      currentStatus: OrderStatus;
    }) => {
      const mutationKey = `${orderId}-${status}`;

      if (pendingMutations.current.has(mutationKey)) {
        const existing = pendingMutations.current.get(mutationKey)!;
        if (Date.now() - existing.startTime < MUTATION_TIMEOUT_MS) {
          throw new Error('Already processing this status change');
        }
        existing.abortController.abort();
        pendingMutations.current.delete(mutationKey);
      }

      if (lastMutationRef.current) {
        const timeSinceLastMutation = Date.now() - lastMutationRef.current.time;
        if (
          lastMutationRef.current.orderId === orderId &&
          timeSinceLastMutation < DEBOUNCE_MS
        ) {
          throw new Error('Please wait a moment before changing status again');
        }
      }

      const abortController = new AbortController();
      const pending: PendingMutation = {
        orderId,
        targetStatus: status,
        startTime: Date.now(),
        abortController,
      };

      pendingMutations.current.set(mutationKey, pending);
      lastMutationRef.current = { orderId, status, time: Date.now() };

      await queryClient.cancelQueries({ queryKey: ['orders'] });
      await queryClient.cancelQueries({ queryKey: ['order', orderId] });

      const previousOrders = queryClient.getQueryData<Order[]>(['orders']);
      const previousOrder = queryClient.getQueryData<Order>(['order', orderId]);

      queryClient.setQueriesData<Order[]>({ queryKey: ['orders'] }, (old) => {
        if (!old) return old;
        return old.map((order) =>
          order.id === orderId
            ? { ...order, status }
            : order
        );
      });

      queryClient.setQueryData<Order>(['order', orderId], (old) => {
        if (!old) return old;
        return { ...old, status };
      });

      return { previousOrders, previousOrder };
    },

    mutationFn: async ({
      orderId,
      status,
    }: {
      orderId: string;
      status: OrderStatus;
      currentStatus: OrderStatus;
    }) => {
      const mutationKey = `${orderId}-${status}`;

      try {
        options?.onMutateStart?.();
        const result = await ordersService.updateOrderStatus(orderId, status);
        return { result };
      } catch (error) {
        throw error;
      } finally {
        pendingMutations.current.delete(mutationKey);
      }
    },

    onSuccess: (data, variables) => {
      pendingMutations.current.delete(`${variables.orderId}-${variables.status}`);

      queryClient.invalidateQueries({ queryKey: ['orders'] });
      queryClient.invalidateQueries({ queryKey: ['order', variables.orderId] });

      const statusLabel = data.result.status.replace('_', ' ').toUpperCase();
      toast.success(`Order #${variables.orderId.slice(-6)} → ${statusLabel}`);

      options?.onMutateSuccess?.(variables.currentStatus);
    },

    onError: (error, variables, context) => {
      pendingMutations.current.delete(`${variables.orderId}-${variables.status}`);

      if (context?.previousOrders) {
        queryClient.setQueryData(['orders'], context.previousOrders);
      }
      if (context?.previousOrder) {
        queryClient.setQueryData(['order', variables.orderId], context.previousOrder);
      }

      const message = error instanceof Error ? error.message : 'Failed to update order';
      toast.error(message);

      options?.onMutateError?.(error as Error, variables.currentStatus);
    },
  });

  const updateStatus = useCallback(
    (orderId: string, newStatus: OrderStatus, currentStatus: OrderStatus) => {
      if (newStatus === currentStatus) {
        toast('Order is already in this status');
        return;
      }

      const validTransitions: Record<OrderStatus, OrderStatus[]> = {
        new: ['accepted', 'cancelled'],
        accepted: ['preparing', 'cancelled'],
        preparing: ['ready', 'cancelled'],
        ready: ['dispatched', 'delivered'],
        dispatched: ['delivered'],
        delivered: [],
        cancelled: [],
      };

      const allowed = validTransitions[currentStatus] || [];
      if (!allowed.includes(newStatus)) {
        toast.error(`Cannot change from ${currentStatus} to ${newStatus}`);
        return;
      }

      mutation.mutate({ orderId, status: newStatus, currentStatus });
    },
    [mutation]
  );

  const isUpdating = mutation.isPending;
  const currentMutation = mutation.variables;

  return {
    updateStatus,
    isUpdating,
    currentMutation,
    error: mutation.error,
    reset: mutation.reset,
  };
}

export function useOrderOptimisticUpdate() {
  const queryClient = useQueryClient();

  const optimisticUpdate = useCallback(
    (orderId: string, newStatus: OrderStatus) => {
      queryClient.setQueriesData<Order[]>({ queryKey: ['orders'] }, (old) => {
        if (!old) return old;
        return old.map((order) =>
          order.id === orderId ? { ...order, status: newStatus } : order
        );
      });
    },
    [queryClient]
  );

  const rollback = useCallback(
    (orderId: string, previousOrder: Order | undefined) => {
      if (previousOrder) {
        queryClient.setQueryData(['order', orderId], previousOrder);
      }
      queryClient.invalidateQueries({ queryKey: ['orders'] });
    },
    [queryClient]
  );

  return { optimisticUpdate, rollback };
}
