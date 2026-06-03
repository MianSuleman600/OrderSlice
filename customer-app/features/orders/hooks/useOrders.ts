// features/orders/hooks/useOrders.ts

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { useRouter } from 'next/navigation';
import { orderApi } from '../api/orderApi';
import { redirectToGateway } from '../lib/gatewayRedirect';
import type { PlaceOrderPayload, PaymentInitResult, OrderPaymentStatus } from '../types';

export function useOrders(limit = 20, offset = 0) {
  return useQuery({
    queryKey: ['customer-orders', limit, offset],
    queryFn: () => orderApi.getOrders(limit, offset),
    staleTime: 1000 * 30,
  });
}

export function useOrderById(orderId: string) {
  return useQuery({
    queryKey: ['customer-order', orderId],
    queryFn: () => orderApi.getOrderById(orderId),
    enabled: !!orderId,
    refetchInterval: 30000,
    staleTime: 10000,
  });
}

export function useConfirmDelivery(orderId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => orderApi.confirmDelivery(orderId),
    onSuccess: () => {
      toast.success('Thanks! Order marked as received.');
      queryClient.invalidateQueries({ queryKey: ['customer-order', orderId] });
      queryClient.invalidateQueries({ queryKey: ['customer-orders'] });
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Could not confirm delivery.');
    },
  });
}

export function usePlaceOrder() {
  const queryClient = useQueryClient();
  const router = useRouter();

  return useMutation({
    mutationFn: (data: PlaceOrderPayload) => orderApi.placeOrder(data),
    onSuccess: ({ order, payment }) => {
      queryClient.invalidateQueries({ queryKey: ['customer-orders'] });
      queryClient.invalidateQueries({ queryKey: ['customer-cart'] });
      toast.success('Order placed successfully!');

      if (!redirectToGateway(payment)) {
        router.push(`/orders/${order.id}`);
      }
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to place order.');
    },
  });
}

export function useInitiatePayment() {
  return useMutation({
    mutationFn: ({ orderId, provider, returnUrl, customerMobile }: { orderId: string; provider: string; returnUrl: string; customerMobile?: string }) =>
      orderApi.initiatePayment(orderId, provider, returnUrl, customerMobile),
    onSuccess: (result: PaymentInitResult) => {
      redirectToGateway(result);
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to initiate payment.');
    },
  });
}

export function usePaymentStatus(orderId: string) {
  return useQuery({
    queryKey: ['order-payment-status', orderId],
    queryFn: () => orderApi.getPaymentStatus(orderId),
    enabled: !!orderId,
    refetchInterval: 10000,
  });
}

export function useConfirmPayment() {
  return useMutation({
    mutationFn: ({ transactionId, providerData }: { transactionId: string; providerData: Record<string, string> }) =>
      orderApi.confirmPayment(transactionId, providerData),
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to confirm payment.');
    },
  });
}
