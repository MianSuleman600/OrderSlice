export type PaymentProvider = 'jazzcash' | 'easypaisa';

export type PaymentTxnStatus = 'pending' | 'processing' | 'succeeded' | 'failed' | 'refunded' | 'partially_refunded';

export type PayoutStatus = 'pending' | 'processing' | 'completed' | 'failed' | 'cancelled';

export interface PaymentTransaction {
  id: string;
  shopId: string;
  orderId?: string | null;
  customerId?: string | null;
  provider: PaymentProvider;
  transactionId?: string | null;
  amount: number;
  currency: string;
  status: PaymentTxnStatus;
  errorMessage?: string | null;
  refundedAmount?: number | null;
  createdAt: string;
  processedAt?: string | null;
}

export interface PaymentGatewayInfo {
  id: string;
  provider: PaymentProvider;
  isActive: boolean;
  isTestMode: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface GatewayAvailability {
  provider: string;
  available: boolean;
}

export interface PayoutRecord {
  id: string;
  shopId: string;
  amount: number;
  bankAccountName: string;
  bankName: string;
  bankAccountNumber: string;
  status: PayoutStatus;
  processorRef?: string | null;
  processedAt?: string | null;
  notes?: string | null;
  createdAt: string;
}

export interface PaymentSummary {
  totalRevenue: number;
  totalRefunded: number;
  platformCommission: number;
  netRevenue: number;
  totalPayouts: number;
  pendingPayouts: number;
  availableBalance: number;
  transactionCount: number;
  payoutCount: number;
}

export interface PlanConfig {
  id: string;
  name: string;
  description: string;
  popular?: boolean;
  pricing: {
    monthly: number;
    yearly: number;
    lifetime: number;
    currency: string;
  };
  features: Array<{ text: string; included: boolean }>;
  supportedPaymentGateways: string[];
  monthlyOrderLimit: number;
  priority: number;
}

export interface SubscriptionInfo {
  planId: string;
  planTier: string;
  status: string;
  orderCount?: number;
  currentPeriodStart?: string;
  currentPeriodEnd?: string;
  billingCycleStart?: string;
}

export interface PayoutAccount {
  bankAccountName: string;
  bankName: string;
  bankAccountNumber: string;
  bankCode?: string;
  jazzcashNumber?: string;
  easypaisaNumber?: string;
}

export interface GatewayConfigForm {
  merchantId: string;
  secretKey: string;
  apiKey?: string;
  isTestMode: boolean;
}
