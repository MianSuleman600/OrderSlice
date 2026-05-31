'use client';

import { useQuery } from '@tanstack/react-query';
import { ordersService } from '../services/ordersService';
import { useOrderMutation } from './useOrderMutation';
import type { OrderStatus, Order } from '../schemas/orderSchemas';

const ORDER_DETAIL_STALE_TIME = 15_000;
const ORDERS_STALE_TIME = 10_000;

export function useOrder(orderId?: string) {
  return useQuery({
    queryKey: ['order', orderId],
    queryFn: () => ordersService.getOrderById(orderId!),
    enabled: Boolean(orderId),
    staleTime: ORDER_DETAIL_STALE_TIME,
    retry: 2,
    retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 5000),
  });
}

export function useOrders(params?: {
  status?: string;
  orderType?: string;
  limit?: number;
}) {
  return useQuery({
    queryKey: ['orders', params],
    queryFn: () => ordersService.getOrders(params),
    staleTime: ORDERS_STALE_TIME,
    refetchInterval: 30_000,
    retry: 2,
  });
}

export function useUpdateOrderStatus() {
  const { updateStatus, isUpdating, currentMutation, error, reset } = useOrderMutation({
    onMutateStart: () => {
      document.body.style.cursor = 'wait';
    },
    onMutateSuccess: () => {
      document.body.style.cursor = 'default';
    },
    onMutateError: () => {
      document.body.style.cursor = 'default';
    },
  });

  return {
    mutate: updateStatus,
    mutateAsync: async (variables: { orderId: string; status: OrderStatus; currentStatus: OrderStatus }) => {
      updateStatus(variables.orderId, variables.status, variables.currentStatus);
    },
    isPending: isUpdating,
    isLoading: isUpdating,
    isUpdating,
    currentMutation,
    error,
    reset,
  };
}

export function useIsOrderLocked(orderId: string | undefined) {
  return useQuery({
    queryKey: ['order-lock', orderId],
    queryFn: async () => {
      if (!orderId) return false;
      const response = await fetch(`/api/orders/${orderId}/lock-status`).catch(() => ({ locked: false, lockedBy: null })) as { locked: boolean; lockedBy: string | null };
      return response.locked ?? false;
    },
    enabled: Boolean(orderId),
    staleTime: 5_000,
    refetchInterval: 5_000,
  });
}

