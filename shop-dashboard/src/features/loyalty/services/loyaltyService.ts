import apiClient from '@/lib/apiClient';

export interface LoyaltyStats {
  totalAccounts:          number;
  totalPointsIssued:      number;
  totalPointsRedeemed:    number;
  totalPointsOutstanding: number;
  recentTransactions:     LoyaltyTransaction[];
}

export interface LoyaltyTransaction {
  id:        string;
  type:      string;
  points:    number;
  createdAt: string;
  CustomerLoyaltyAccount?: {
    Customer?: {
      profile?: { user?: { email?: string } } | null;
    };
  };
}

export interface LoyaltyCustomer {
  id:            string;
  customerId:    string;
  customerName:  string | null;
  customerEmail: string | null;
  pointsBalance: number;
  totalEarned:   number;
  totalRedeemed: number;
  createdAt:     string;
}

const unwrap = <T>(payload: unknown): T => {
  if (payload && typeof payload === 'object' && 'data' in (payload as Record<string, unknown>)) {
    return (payload as Record<string, unknown>).data as T;
  }
  return payload as T;
};

export const loyaltyService = {
  async getStats(): Promise<LoyaltyStats> {
    const res = await apiClient.get('/shop/loyalty/stats');
    return unwrap<LoyaltyStats>(res.data);
  },

  async getCustomers(): Promise<LoyaltyCustomer[]> {
    const res = await apiClient.get('/shop/loyalty/customers');
    const data = unwrap<LoyaltyCustomer[]>(res.data);
    return Array.isArray(data) ? data : [];
  },
};
