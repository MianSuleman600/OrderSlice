// Re-exports from the new DB-backed PlanService for backward compatibility.
// All plan data is now managed dynamically via the Plan table.
// Use PlanService directly for new code.

export { PlanService as default, planRank } from "../services/plan.service.js";
export type { PlanData } from "../services/plan.service.js";

// Legacy type aliases (kept for imports that still reference plan-defaults.ts)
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

export const RESOURCE_CONFIG = {
  banners: { planField: "maxBanners" as const, label: "Promotion banners" },
  menuItems: { planField: "maxMenuItems" as const, label: "Menu items" },
  categories: { planField: "maxCategories" as const, label: "Menu categories" },
  inventoryItems: { planField: "maxInventoryItems" as const, label: "Inventory items" },
  ordersPerDay: { planField: "maxOrdersPerDay" as const, label: "Orders per day" },
  teamMembers: { planField: "maxTeamMembers" as const, label: "Team members" },
} as const;

export type ResourceKey = keyof typeof RESOURCE_CONFIG;
