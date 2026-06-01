import { z } from "zod";

const positiveOrUnlimited = z.number().int().refine(
  (n) => n === -1 || n > 0,
  { message: "Must be -1 (unlimited) or a positive integer" },
);

const featureOverride = z.boolean().optional();

export const assignPlanSchema = z.object({
  tier: z.enum(["monthly", "yearly", "lifetime"]),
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

export type AssignPlanDTO     = z.infer<typeof assignPlanSchema>;
export type UpdateLimitsDTO   = z.infer<typeof updateLimitsSchema>;
export type GrantGraceDTO     = z.infer<typeof grantGraceSchema>;
