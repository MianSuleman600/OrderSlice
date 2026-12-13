import { PlanRepository, type PlanRecord } from "../admin/plans/plan.repository.js";
import { HYBRID_PLAN_ID } from "../features/billing/billing.terms.js";
import { describeHybridPricing, getHybridPricing } from "../features/billing/hybrid-pricing.service.js";

export type PlanData = {
  id: string;
  name: string;
  description: string;
  popular: boolean;
  priority: number;
  pricing: { monthly: number; yearly: number; lifetime: number; currency: string };
  monthlyOrderLimit: number;
  maxBanners: number;
  maxMenuItems: number;
  maxCategories: number;
  maxInventoryItems: number;
  maxOrdersPerDay: number;
  maxTeamMembers: number;
  pushNotifications: boolean;
  onlinePayments: boolean;
  advancedReports: boolean;
  loyaltyProgram: boolean;
  displayFeatures: unknown;
  supportedGateways: unknown;
};

// Defaults for bootstrapping an empty catalog.
const DEFAULT_PLANS: PlanData[] = [
  {
    id: "monthly", name: "Monthly", description: "Perfect for small restaurants starting online.",
    popular: false, priority: 0,
    pricing: { monthly: 1999, yearly: 0, lifetime: 0, currency: "PKR" },
    monthlyOrderLimit: 50,
    maxBanners: 3, maxMenuItems: 50, maxCategories: 10, maxInventoryItems: 30,
    maxOrdersPerDay: 50, maxTeamMembers: 2,
    pushNotifications: false, onlinePayments: true, advancedReports: false, loyaltyProgram: false,
    displayFeatures: [
      { text: "Up to 50 menu items", included: true },
      { text: "Up to 10 categories", included: true },
      { text: "3 promotion banners", included: true },
      { text: "30 inventory items", included: true },
      { text: "50 orders per day", included: true },
      { text: "Cash on Delivery", included: true },
      { text: "JazzCash payments", included: true },
      { text: "EasyPaisa payments", included: true },
    ],
    supportedGateways: ["cash", "jazzcash", "easypaisa"],
  },
  {
    id: "yearly", name: "Yearly", description: "Best for growing restaurants and high demand shops.",
    popular: true, priority: 1,
    pricing: { monthly: 0, yearly: 19990, lifetime: 0, currency: "PKR" },
    monthlyOrderLimit: 500,
    maxBanners: 10, maxMenuItems: 200, maxCategories: 30, maxInventoryItems: 150,
    maxOrdersPerDay: 500, maxTeamMembers: 5,
    pushNotifications: true, onlinePayments: true, advancedReports: true, loyaltyProgram: true,
    displayFeatures: [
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
    supportedGateways: ["cash", "jazzcash", "easypaisa"],
  },
  {
    id: "lifetime", name: "Lifetime", description: "Unlimited access forever for high-volume businesses.",
    popular: false, priority: 2,
    pricing: { monthly: 0, yearly: 0, lifetime: 49990, currency: "PKR" },
    monthlyOrderLimit: -1,
    maxBanners: -1, maxMenuItems: -1, maxCategories: -1, maxInventoryItems: -1,
    maxOrdersPerDay: -1, maxTeamMembers: -1,
    pushNotifications: true, onlinePayments: true, advancedReports: true, loyaltyProgram: true,
    displayFeatures: [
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
    supportedGateways: ["cash", "jazzcash", "easypaisa"],
  },
];

function recordToPlanData(rec: PlanRecord): PlanData {
  return {
    id: rec.id,
    name: rec.name,
    description: rec.description,
    popular: rec.popular,
    priority: rec.priority,
    pricing: {
      monthly: Number(rec.monthlyPrice),
      yearly: Number(rec.yearlyPrice),
      lifetime: Number(rec.lifetimePrice),
      currency: rec.currency,
    },
    monthlyOrderLimit: rec.monthlyOrderLimit,
    maxBanners: rec.maxBanners,
    maxMenuItems: rec.maxMenuItems,
    maxCategories: rec.maxCategories,
    maxInventoryItems: rec.maxInventoryItems,
    maxOrdersPerDay: rec.maxOrdersPerDay,
    maxTeamMembers: rec.maxTeamMembers,
    pushNotifications: rec.pushNotifications,
    onlinePayments: rec.onlinePayments,
    advancedReports: rec.advancedReports,
    loyaltyProgram: rec.loyaltyProgram,
    displayFeatures: rec.displayFeatures,
    supportedGateways: rec.supportedGateways,
  };
}

async function getAllPlans(): Promise<PlanData[]> {
  return Promise.all((await PlanRepository.findAll()).map(currentPlanData));
}

async function getPlanById(id: string): Promise<PlanData | undefined> {
  const record = await PlanRepository.findById(id);
  return record ? currentPlanData(record) : undefined;
}

async function currentPlanData(record: PlanRecord): Promise<PlanData> {
  const plan = recordToPlanData(record);
  if (record.id !== HYBRID_PLAN_ID) return plan;
  const { monthlyPrice, description, displayFeatures } = describeHybridPricing(await getHybridPricing(), record.displayFeatures);
  return { ...plan, description, displayFeatures, pricing: { ...plan.pricing, monthly: monthlyPrice } };
}

export const PlanService = {
  getAll: getAllPlans,
  getById: getPlanById,

  async getTierDefaults(): Promise<PlanData[]> {
    return getAllPlans();
  },

  async seedDefaults(): Promise<void> {
    const count = await PlanRepository.count();
    if (count > 0) return;
    for (const plan of DEFAULT_PLANS) {
      await PlanRepository.upsert(plan.id, {
        name: plan.name,
        description: plan.description,
        popular: plan.popular,
        priority: plan.priority,
        monthlyPrice: plan.pricing.monthly,
        yearlyPrice: plan.pricing.yearly,
        lifetimePrice: plan.pricing.lifetime,
        currency: plan.pricing.currency,
        monthlyOrderLimit: plan.monthlyOrderLimit,
        maxBanners: plan.maxBanners,
        maxMenuItems: plan.maxMenuItems,
        maxCategories: plan.maxCategories,
        maxInventoryItems: plan.maxInventoryItems,
        maxOrdersPerDay: plan.maxOrdersPerDay,
        maxTeamMembers: plan.maxTeamMembers,
        pushNotifications: plan.pushNotifications,
        onlinePayments: plan.onlinePayments,
        advancedReports: plan.advancedReports,
        loyaltyProgram: plan.loyaltyProgram,
        displayFeatures: plan.displayFeatures as any,
        supportedGateways: plan.supportedGateways as any,
      });
    }
  },
};

export const planRank = (tier: string): number => {
  const map: Record<string, number> = { monthly: 0, yearly: 1, lifetime: 2 };
  return map[tier] ?? 0;
};
