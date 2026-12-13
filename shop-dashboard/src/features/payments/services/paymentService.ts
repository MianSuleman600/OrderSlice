import apiClient from '@/lib/apiClient';
import type { PaymentGatewayInfo, PaymentTransaction, PaymentSummary, PayoutRecord, PlanConfig, SubscriptionInfo, GatewayAvailability } from '@/src/features/payments/types';

type PlanResponse = Omit<PlanConfig, 'features' | 'supportedPaymentGateways'> & {
  displayFeatures?: PlanConfig['features'] | null;
  supportedGateways?: string[] | null;
  features?: PlanConfig['features'] | null;
  supportedPaymentGateways?: string[] | null;
};

const unwrapData = <T,>(response: unknown): T => {
  if (response && typeof response === 'object' && 'data' in (response as Record<string, unknown>) && (response as Record<string, unknown>).data !== null) {
    const d = (response as { data: unknown }).data;
    if (d && typeof d === 'object' && 'data' in (d as Record<string, unknown>)) {
      return (d as { data: T }).data;
    }
    return d as T;
  }
  return response as T;
};

export const paymentService = {
  async getGatewayConfigs(): Promise<PaymentGatewayInfo[]> {
    const response = await apiClient.get('/owner/payments/gateway/configs');
    return unwrapData<PaymentGatewayInfo[]>(response);
  },

  async getGatewayConfig(provider: string): Promise<PaymentGatewayInfo | null> {
    const response = await apiClient.get(`/owner/payments/gateway/config/${provider}`);
    return unwrapData<PaymentGatewayInfo | null>(response);
  },

  async saveGatewayConfig(provider: string, data: { apiKey?: string; secretKey?: string; merchantId?: string; isTestMode?: boolean }): Promise<PaymentGatewayInfo> {
    const response = await apiClient.post('/owner/payments/gateway/config', { provider, ...data });
    return unwrapData<PaymentGatewayInfo>(response);
  },

  async deleteGatewayConfig(provider: string): Promise<void> {
    await apiClient.delete(`/owner/payments/gateway/config/${provider}`);
  },

  async getGatewayAvailability(): Promise<GatewayAvailability[]> {
    const response = await apiClient.get('/owner/payments/gateway/availability');
    return unwrapData<GatewayAvailability[]>(response);
  },

  async getPaymentSummary(): Promise<PaymentSummary> {
    const response = await apiClient.get('/owner/payments/summary');
    return unwrapData<PaymentSummary>(response);
  },

  async listTransactions(): Promise<PaymentTransaction[]> {
    const response = await apiClient.get('/owner/payments/transactions');
    return unwrapData<PaymentTransaction[]>(response);
  },

  async listPayouts(): Promise<PayoutRecord[]> {
    const response = await apiClient.get('/owner/payments/payouts');
    return unwrapData<PayoutRecord[]>(response);
  },

  async requestPayout(data: {
    amount: number;
    bankAccountName: string;
    bankName: string;
    bankAccountNumber: string;
    bankCode?: string;
    notes?: string;
  }): Promise<PayoutRecord> {
    const response = await apiClient.post('/owner/payments/payouts', data);
    return unwrapData<PayoutRecord>(response);
  },

  async getPlans(): Promise<PlanConfig[]> {
    const response = await apiClient.get('/admin/plans/tiers');
    return unwrapData<PlanResponse[]>(response).map(plan => {
      const features = plan.displayFeatures ?? plan.features;
      const gateways = plan.supportedGateways ?? plan.supportedPaymentGateways;
      return {
        ...plan,
        features: Array.isArray(features) ? features.filter(feature =>
          feature && typeof feature.text === 'string' && typeof feature.included === 'boolean') : [],
        supportedPaymentGateways: Array.isArray(gateways) ? gateways.filter(gateway => typeof gateway === 'string') : [],
      };
    });
  },

  async getSubscription(): Promise<SubscriptionInfo | null> {
    const response = await apiClient.get('/owner/subscription');
    return unwrapData<SubscriptionInfo>(response);
  },

  async getDashboardAnalytics(days = 30): Promise<{
    summary: { totalOrders: number; totalRevenue: number; avgOrderValue: number };
    revenueTrend: Array<{ date: string; revenue: number; orders: number }>;
    topItems: Array<{ name: string; quantity: number; revenue: number }>;
    peakHours: Array<{ day: string; hour: number; count: number }>;
  }> {
    const response = await apiClient.get(`/owner/payments/analytics?days=${days}`);
    return unwrapData(response);
  },
};
