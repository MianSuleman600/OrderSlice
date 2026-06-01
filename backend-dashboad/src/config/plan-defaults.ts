export interface QuotaLimits {
  maxBanners: number;
  maxMenuItems: number;
  maxCategories: number;
  maxInventoryItems: number;
  maxOrdersPerDay: number;
  maxTeamMembers: number;
}

export interface PlanFeatures {
  pushNotifications: boolean;
  onlinePayments: boolean;
  advancedReports: boolean;
  loyaltyProgram: boolean;
}

export interface PlanPricing {
  monthly: number;
  yearly: number;
  lifetime: number;
  currency: string;
}

export interface PlanFeature {
  text: string;
  included: boolean;
}

export interface PlanConfig extends QuotaLimits, PlanFeatures {
  id: string;
  name: string;
  description: string;
  popular?: boolean;
  pricing: PlanPricing;
  features: PlanFeature[];
  supportedPaymentGateways: string[];
  monthlyOrderLimit: number;
  priority: number;
}

/* =========================
   PLAN FEATURES (LOGIC LAYER)
========================= */

export const PLAN_FEATURES: Record<string, PlanFeatures> = {
  monthly: {
    pushNotifications: false,
    onlinePayments: true,
    advancedReports: false,
    loyaltyProgram: false,
  },
  yearly: {
    pushNotifications: true,
    onlinePayments: true,
    advancedReports: true,
    loyaltyProgram: true,
  },
  lifetime: {
    pushNotifications: true,
    onlinePayments: true,
    advancedReports: true,
    loyaltyProgram: true,
  },
};

/* =========================
   PLAN LIMITS (QUOTAS)
========================= */

export const PLAN_DEFAULTS: Record<string, QuotaLimits> = {
  monthly: {
    maxBanners: 3,
    maxMenuItems: 50,
    maxCategories: 10,
    maxInventoryItems: 30,
    maxOrdersPerDay: 50,
    maxTeamMembers: 2,
  },
  yearly: {
    maxBanners: 10,
    maxMenuItems: 200,
    maxCategories: 30,
    maxInventoryItems: 150,
    maxOrdersPerDay: 500,
    maxTeamMembers: 5,
  },
  lifetime: {
    maxBanners: -1,
    maxMenuItems: -1,
    maxCategories: -1,
    maxInventoryItems: -1,
    maxOrdersPerDay: -1,
    maxTeamMembers: -1,
  },
};

/* =========================
   PLAN PRICING + DISPLAY
========================= */

export const PLAN_PRICING: Record<string, Omit<
  PlanConfig,
  keyof QuotaLimits | keyof PlanFeatures
>> = {
  monthly: {
    id: "monthly",
    name: "Monthly",
    description: "Perfect for small restaurants starting online.",
    popular: false,
    pricing: {
      monthly: 1999,
      yearly: 0,
      lifetime: 0,
      currency: "PKR",
    },
    features: [
      { text: "Up to 50 menu items", included: true },
      { text: "Up to 10 categories", included: true },
      { text: "3 promotion banners", included: true },
      { text: "30 inventory items", included: true },
      { text: "50 orders per day", included: true },
      { text: "Cash on Delivery", included: true },
      { text: "JazzCash payments", included: true },
      { text: "EasyPaisa payments", included: true },
    ],
    supportedPaymentGateways: ["cash", "jazzcash", "easypaisa"],
    monthlyOrderLimit: 50,
    priority: 0,
  },

  yearly: {
    id: "yearly",
    name: "Yearly",
    description: "Best for growing restaurants and high demand shops.",
    popular: true,
    pricing: {
      monthly: 0,
      yearly: 19990,
      lifetime: 0,
      currency: "PKR",
    },
    features: [
      { text: "Up to 200 menu items", included: true },
      { text: "Up to 30 categories", included: true },
      { text: "10 promotion banners", included: true },
      { text: "150 inventory items", included: true },
      { text: "500 orders per day", included: true },
      { text: "Cash on Delivery", included: true },
      { text: "JazzCash payments", included: true },
      { text: "EasyPaisa payments", included: true },
      { text: "Push notifications", included: true },
      { text: "Online payments", included: true },
      { text: "Loyalty program", included: true },
      { text: "Advanced reports", included: true },
    ],
    supportedPaymentGateways: ["cash", "jazzcash", "easypaisa"],
    monthlyOrderLimit: 500,
    priority: 1,
  },

  lifetime: {
    id: "lifetime",
    name: "Lifetime",
    description: "Unlimited access forever for high-volume businesses.",
    pricing: {
      monthly: 0,
      yearly: 0,
      lifetime: 49990,
      currency: "PKR",
    },
    features: [
      { text: "Unlimited menu items", included: true },
      { text: "Unlimited categories", included: true },
      { text: "Unlimited banners", included: true },
      { text: "Unlimited inventory", included: true },
      { text: "Unlimited orders", included: true },
      { text: "Cash on Delivery", included: true },
      { text: "JazzCash payments", included: true },
      { text: "EasyPaisa payments", included: true },
      { text: "Push notifications", included: true },
      { text: "Online payments", included: true },
      { text: "Loyalty program", included: true },
      { text: "Advanced reports", included: true },
      { text: "Multi-branch support", included: true },
      { text: "API access", included: true },
    ],
    supportedPaymentGateways: ["cash", "jazzcash", "easypaisa"],
    monthlyOrderLimit: -1,
    priority: 2,
  },
};

/* =========================
   RESOURCE CONFIG
========================= */

export const RESOURCE_CONFIG = {
  banners: { planField: "maxBanners" as const, label: "Promotion banners" },
  menuItems: { planField: "maxMenuItems" as const, label: "Menu items" },
  categories: { planField: "maxCategories" as const, label: "Menu categories" },
  inventoryItems: { planField: "maxInventoryItems" as const, label: "Inventory items" },
  ordersPerDay: { planField: "maxOrdersPerDay" as const, label: "Orders per day" },
  teamMembers: { planField: "maxTeamMembers" as const, label: "Team members" },
} as const;

export type ResourceKey = keyof typeof RESOURCE_CONFIG;

/* =========================
   HELPERS
========================= */

export const planRank = (tier: string): number =>
  ({ monthly: 0, yearly: 1, lifetime: 2 })[tier] ?? 0;

export function getPlanPricing(tier: string): PlanConfig {
  const entry = PLAN_PRICING[tier] ?? PLAN_PRICING.monthly;
  const limits = PLAN_DEFAULTS[tier] ?? PLAN_DEFAULTS.monthly;
  const features = PLAN_FEATURES[tier] ?? PLAN_FEATURES.monthly;

  return {
    ...limits,
    ...features,
    ...entry,
  } as PlanConfig;
}