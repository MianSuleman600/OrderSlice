import apiClient from '@/lib/apiClient';

export type LoyaltyBalance = {
  pointsBalance: number;
  totalEarned: number;
  totalRedeemed: number;
  tier: string;
  config: {
    enabled: boolean;
    threshold: number;
    value: number;
    /** Rupees per point (value / threshold). */
    pointValue: number;
  };
};

export const loyaltyApi = {
  getBalance: async (shopId: string): Promise<LoyaltyBalance> => {
    const res = await apiClient.get<{ success: boolean; data: LoyaltyBalance }>(
      '/loyalty/balance',
      { params: { shopId } },
    );
    return res.data.data;
  },
};
