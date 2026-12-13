import { z } from "zod";

const positiveOrUnlimited = z.number().int().refine(
  (n) => n === -1 || n > 0,
  { message: "Must be -1 (unlimited) or a positive integer" },
);

const featureOverride = z.boolean().optional();

export const createSubscriptionSchema = z.object({
  tier: z.string().min(1, "Plan tier is required").max(50),
  billingInterval: z.enum(["monthly", "yearly", "lifetime"]).optional(),
});

export const assignPlanSchema = z.object({
  tier: z.string().min(1, "Plan tier is required"),
  billingInterval: z.enum(["monthly", "yearly", "lifetime"]).optional(),
  note: z.string().max(500).optional(),
  graceDays: z.number().int().min(0).max(90).optional(),
  customLimits: z
    .object({
      maxBanners:        positiveOrUnlimited.optional(),
      maxMenuItems:      positiveOrUnlimited.optional(),
      maxCategories:     positiveOrUnlimited.optional(),
      maxInventoryItems: positiveOrUnlimited.optional(),
      maxOrdersPerDay:   positiveOrUnlimited.optional(),
      maxTeamMembers:    positiveOrUnlimited.optional(),
      featurePushNotifications: featureOverride,
      featureOnlinePayments:    featureOverride,
      featureAdvancedReports:   featureOverride,
      featureLoyaltyProgram:    featureOverride,
    })
    .optional(),
});

export const updateLimitsSchema = z.object({
  maxBanners:        positiveOrUnlimited.optional(),
  maxMenuItems:      positiveOrUnlimited.optional(),
  maxCategories:     positiveOrUnlimited.optional(),
  maxInventoryItems: positiveOrUnlimited.optional(),
  maxOrdersPerDay:   positiveOrUnlimited.optional(),
  maxTeamMembers:    positiveOrUnlimited.optional(),
  featurePushNotifications: featureOverride,
  featureOnlinePayments:    featureOverride,
  featureAdvancedReports:   featureOverride,
  featureLoyaltyProgram:    featureOverride,
});

export const grantGraceSchema = z.object({
  graceDays: z.number().int().min(1).max(90),
  note:      z.string().max(500).optional(),
});

export const shopIdParamSchema = z.object({
  shopId: z.string().uuid("Invalid shop ID"),
});

// Pagination query for the plans-with-shops list and the subscriptions list.
export const planListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
});

export const subscriptionListQuerySchema = planListQuerySchema.extend({
  status: z.string().min(1).max(50).optional(),
});

// CRUD schemas for plan definitions
export const createPlanSchema = z.object({
  id: z.string().min(1).max(50),
  name: z.string().min(1).max(100),
  description: z.string().max(500).default(""),
  popular: z.boolean().default(false),
  priority: z.number().int().default(0),
  monthlyPrice: z.number().min(0).default(0),
  yearlyPrice: z.number().min(0).default(0),
  lifetimePrice: z.number().min(0).default(0),
  currency: z.string().default("PKR"),
  monthlyOrderLimit: z.number().int().default(50),
  maxBanners: z.number().int().default(0),
  maxMenuItems: z.number().int().default(0),
  maxCategories: z.number().int().default(0),
  maxInventoryItems: z.number().int().default(0),
  maxOrdersPerDay: z.number().int().default(0),
  maxTeamMembers: z.number().int().default(0),
  pushNotifications: z.boolean().default(false),
  onlinePayments: z.boolean().default(true),
  advancedReports: z.boolean().default(false),
  loyaltyProgram: z.boolean().default(false),
  displayFeatures: z.array(z.object({
    text: z.string(),
    included: z.boolean(),
  })).default([]),
  supportedGateways: z.array(z.string()).default([]),
});

export const updatePlanSchema = createPlanSchema.partial().omit({ id: true });

export type PlanListQueryDTO         = z.infer<typeof planListQuerySchema>;
export type SubscriptionListQueryDTO = z.infer<typeof subscriptionListQuerySchema>;
export type AssignPlanDTO     = z.infer<typeof assignPlanSchema>;
export type UpdateLimitsDTO   = z.infer<typeof updateLimitsSchema>;
export type GrantGraceDTO     = z.infer<typeof grantGraceSchema>;
export type CreatePlanDTO     = z.infer<typeof createPlanSchema>;
export type UpdatePlanDTO     = z.infer<typeof updatePlanSchema>;
