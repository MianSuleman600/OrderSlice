// features/orders/api/orderApi.ts
// API service for customer order operations (authenticated)
// Backend controller responses:
//   placeOrder:  { success, data: { order, payment? } }
//   getOrders:   { success, data: { orders, total } }
//   getOrderById:{ success, data: { order } }

import apiClient from '@/lib/apiClient';
import type { Order, PlaceOrderPayload, PaymentInitResult, OrderPaymentStatus } from '../types';

type PlaceOrderResult = { order: Order; payment: PaymentInitResult | null } | { queued: true };

export const orderApi = {
  placeOrder: async (data: PlaceOrderPayload): Promise<PlaceOrderResult> => {
    const res = await apiClient.post<{ success: boolean; data: PlaceOrderResult }>('/orders', data);
    return res.data.data;
  },

  getOrders: async (limit = 20, offset = 0): Promise<{ orders: Order[]; total: number }> => {
    const res = await apiClient.get<{ success: boolean; data: { orders: Order[]; total: number } }>(
      '/orders', { params: { limit, offset } }
    );
    return res.data.data;
  },

  getOrderById: async (orderId: string): Promise<Order> => {
    const res = await apiClient.get<{ success: boolean; data: { order: Order } }>(`/orders/${orderId}`);
    return res.data.data.order;
  },

  reorder: async (orderId: string, input: { fulfillment: 'delivery'; addressId: string } | { fulfillment: 'takeaway' }) => {
    const res = await apiClient.post<{ data: { unavailable: string[] } }>(`/orders/${orderId}/reorder`, input);
    return res.data.data;
  },

  confirmDelivery: async (orderId: string): Promise<Order> => {
    const res = await apiClient.patch<{ success: boolean; data: { order: Order } }>(`/orders/${orderId}/confirm-delivery`);
    return res.data.data.order;
  },

  confirmPayment: async (transactionId: string, providerData: Record<string, string>): Promise<any> => {
    const res = await apiClient.post<{ success: boolean; data: any }>(`/payments/confirm/${transactionId}`, providerData);
    return res.data.data;
  },

  initiatePayment: async (orderId: string, provider: string, returnUrl: string, customerMobile?: string): Promise<PaymentInitResult> => {
    const res = await apiClient.post<{ success: boolean; data: PaymentInitResult }>('/payments/initiate', { orderId, provider, returnUrl, customerMobile });
    return res.data.data;
  },

  getPaymentStatus: async (orderId: string): Promise<OrderPaymentStatus> => {
    const res = await apiClient.get<{ success: boolean; data: OrderPaymentStatus }>(`/payments/status/${orderId}`);
    return res.data.data;
  },

  getActiveGroupOrder: async () => {
    const res = await apiClient.get<{ success: boolean; data: any }>('/orders/group/active');
    return res.data.data;
  },

  createOrGetGroupOrder: async () => {
    const res = await apiClient.post<{ success: boolean; data: any }>('/orders/group');
    return res.data.data;
  },

  completeGroupOrder: async (groupOrderId: string) => {
    const res = await apiClient.post<{ success: boolean; data: any }>('/orders/group/complete', { groupOrderId });
    return res.data.data;
  },
};
