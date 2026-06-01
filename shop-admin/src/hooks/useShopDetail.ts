'use client';

import { useQuery } from '@tanstack/react-query';
import { apiGet } from '@/lib/api';

export type ShopDetail = {
  id: string;
  name: string;
  status: string;
  isAcceptingOrders: boolean;
  ordersPausedAt: string | null;
  createdAt: string;
  owner: { fullName: string; email: string };
  profile: {
    shopName: string;
    slug: string | null;
    logoUrl: string | null;
    bannerUrl: string | null;
    city: string | null;
    supportPhone: string | null;
    supportEmail: string | null;
    description: string | null;
    cuisineType: string | null;
    avgRating: number;
    totalReviews: number;
  } | null;
  settings: {
    timezone: string;
    autoAcceptOrders: boolean;
    avgPrepTimeMins: number;
    minOrderAmount: number;
    maxConcurrentOrders: number;
  } | null;
  subscription: {
    planTier: string;
    status: string;
    orderCount: number;
    billingCycleStart: string;
    effectiveLimits: {
      maxBanners: number;
      maxMenuItems: number;
      maxCategories: number;
      maxInventoryItems: number;
      maxOrdersPerDay: number;
      maxTeamMembers: number;
    };
    effectiveFeatures: {
      pushNotifications: boolean;
      onlinePayments: boolean;
      advancedReports: boolean;
      loyaltyProgram: boolean;
    };
    overrideLimits: {
      maxBanners: number | null;
      maxMenuItems: number | null;
      maxCategories: number | null;
      maxInventoryItems: number | null;
      maxOrdersPerDay: number | null;
      maxTeamMembers: number | null;
    };
    overrideFeatures: {
      featurePushNotifications: boolean | null;
      featureOnlinePayments: boolean | null;
      featureAdvancedReports: boolean | null;
      featureLoyaltyProgram: boolean | null;
    };
  } | null;
  usage: {
    banners: { used: number; limit: number };
    menuItems: { used: number; limit: number };
    categories: { used: number; limit: number };
    inventoryItems: { used: number; limit: number };
    ordersToday: { used: number; limit: number };
    teamMembers: { used: number; limit: number };
  };
  counts: { orders: number; menuItems: number; banners: number; inventoryItems: number };
  planHistory: Array<{ id: string; fromTier: string | null; toTier: string; reason: string; note: string | null; createdAt: string }>;
};

export function useShopDetail(shopId: string | null) {
  return useQuery<ShopDetail>({
    queryKey: ['shop', shopId],
    queryFn: () => apiGet<ShopDetail>(`/shops/${shopId}`),
    enabled: !!shopId,
  });
}
