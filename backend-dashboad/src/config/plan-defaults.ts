// src/config/plan-defaults.ts
//
// Centralised plan tier defaults, pricing, and resource configuration.
// -1 = unlimited (sentinel value — never use null for unlimited).

export interface QuotaLimits {
  maxBanners:        number;
  maxMenuItems:      number;
  maxCategories:     number;
  maxInventoryItems: number;
  maxOrdersPerDay:   number;
  maxTeamMembers:    number;
}

export interface PlanPricing {
  monthly: number;
  yearly: number;
  currency: string;
}

export interface PlanFeature {
  text: string;
  included: boolean;
}

export interface PlanConfig extends QuotaLimits {
  id: string;
  name: string;
  description: string;
  popular?: boolean;
  pricing: PlanPricing;
  features: PlanFeature[];
  supportedPaymentGateways: string[];
  commissionRate: number;
  priority: number;
}

export const PLAN_DEFAULTS: Record<string, QuotaLimits> = {
  basic: {
    maxBanners: 3,
    maxMenuItems: 50,
    maxCategories: 5,
    maxInventoryItems: 30,
    maxOrdersPerDay: 50,
    maxTeamMembers: 2,
  },
  pro: {
    maxBanners: 10,
    maxMenuItems: 200,
    maxCategories: 20,
    maxInventoryItems: 150,
    maxOrdersPerDay: 500,
    maxTeamMembers: 5,
  },
  premium: {
    maxBanners: -1,
    maxMenuItems: -1,
    maxCategories: -1,
    maxInventoryItems: -1,
    maxOrdersPerDay: -1,
    maxTeamMembers: -1,
  },
  custom: {
    maxBanners: 3,
    maxMenuItems: 50,
    maxCategories: 5,
    maxInventoryItems: 30,
    maxOrdersPerDay: 50,
    maxTeamMembers: 2,
  },
};

type PlanPricingEntry = Omit<PlanConfig, keyof QuotaLimits>;

export const PLAN_PRICING: Record<string, PlanPricingEntry> = {
  basic: {
    id: "basic",
    name: "Starter",
    description: "Perfect for new restaurants just getting started with online orders.",
    pricing: { monthly: 0, yearly: 0, currency: "PKR" },
    features: [
      { text: "Up to 50 orders per day", included: true },
      { text: "Up to 50 menu items", included: true },
      { text: "5 menu categories", included: true },
      { text: "30 inventory items", included: true },
      { text: "3 promotion banners", included: true },
      { text: "2 team members", included: true },
      { text: "Cash & Card payments", included: true },
      { text: "Basic analytics", included: true },
      { text: "Email support", included: true },
      { text: "JazzCash / EasyPaisa", included: false },
      { text: "Loyalty program", included: false },
      { text: "Advanced reports", included: false },
      { text: "Priority support", included: false },
    ],
    supportedPaymentGateways: ["cash"],
    commissionRate: 3.5,
    priority: 0,
  },
  pro: {
    id: "pro",
    name: "Professional",
    description: "For growing restaurants that need more capacity and features.",
    popular: true,
    pricing: { monthly: 2999, yearly: 29990, currency: "PKR" },
    features: [
      { text: "Up to 500 orders per day", included: true },
      { text: "Up to 200 menu items", included: true },
      { text: "20 menu categories", included: true },
      { text: "150 inventory items", included: true },
      { text: "10 promotion banners", included: true },
      { text: "5 team members", included: true },
      { text: "Cash, JazzCash & EasyPaisa payments", included: true },
      { text: "Advanced analytics", included: true },
      { text: "Email & Chat support", included: true },
      { text: "JazzCash / EasyPaisa", included: true },
      { text: "Loyalty program", included: true },
      { text: "Advanced reports & exports", included: true },
      { text: "Recipe management", included: true },
      { text: "Inventory tracking", included: true },
      { text: "Priority support", included: false },
    ],
    supportedPaymentGateways: ["cash", "jazzcash", "easypaisa"],
    commissionRate: 2.5,
    priority: 1,
  },
  premium: {
    id: "premium",
    name: "Premium",
    description: "For high-volume restaurants that need unlimited everything.",
    pricing: { monthly: 5999, yearly: 59990, currency: "PKR" },
    features: [
      { text: "Unlimited orders per day", included: true },
      { text: "Unlimited menu items", included: true },
      { text: "Unlimited categories", included: true },
      { text: "Unlimited inventory items", included: true },
      { text: "Unlimited banners", included: true },
      { text: "Unlimited team members", included: true },
      { text: "All payment gateways", included: true },
      { text: "Premium analytics & insights", included: true },
      { text: "24/7 Priority support", included: true },
      { text: "JazzCash / EasyPaisa", included: true },
      { text: "Loyalty program", included: true },
      { text: "Advanced reports & exports", included: true },
      { text: "Recipe & inventory management", included: true },
      { text: "Multiple shop locations", included: true },
      { text: "Dedicated account manager", included: true },
      { text: "Custom branding", included: true },
      { text: "API access", included: true },
    ],
    supportedPaymentGateways: ["cash", "jazzcash", "easypaisa"],
    commissionRate: 1.5,
    priority: 2,
  },
  custom: {
    id: "custom",
    name: "Enterprise",
    description: "Tailored solutions for large restaurant chains and enterprises.",
    pricing: { monthly: 0, yearly: 0, currency: "PKR" },
    features: [
      { text: "Custom limits", included: true },
      { text: "All payment gateways", included: true },
      { text: "White-label solution", included: true },
      { text: "Custom integrations", included: true },
      { text: "Dedicated infrastructure", included: true },
      { text: "SLA guarantees", included: true },
      { text: "Priority support 24/7", included: true },
      { text: "Dedicated account manager", included: true },
      { text: "Custom contract terms", included: true },
    ],
    supportedPaymentGateways: ["cash", "jazzcash", "easypaisa"],
    commissionRate: 1.0,
    priority: 3,
  },
};

export const RESOURCE_CONFIG = {
  banners:        { planField: "maxBanners"        as const, label: "Promotion banners"  },
  menuItems:      { planField: "maxMenuItems"      as const, label: "Menu items"         },
  categories:     { planField: "maxCategories"     as const, label: "Menu categories"    },
  inventoryItems: { planField: "maxInventoryItems" as const, label: "Inventory items"    },
  ordersPerDay:   { planField: "maxOrdersPerDay"   as const, label: "Orders per day"     },
  teamMembers:    { planField: "maxTeamMembers"    as const, label: "Team members"       },
} as const;

export type ResourceKey = keyof typeof RESOURCE_CONFIG;

/** Tier rank — used for downgrade detection (higher = better tier). */
export const planRank = (tier: string): number =>
  ({ basic: 0, pro: 1, custom: 1.5, premium: 2 })[tier] ?? 0;

export function getPlanPricing(tier: string): PlanConfig {
  const entry = PLAN_PRICING[tier] ?? PLAN_PRICING.basic;
  const limits = PLAN_DEFAULTS[tier] ?? PLAN_DEFAULTS.basic;
  return { ...limits, ...entry } as PlanConfig;
}
