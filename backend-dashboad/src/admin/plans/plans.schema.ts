// src/admin/plans/plans.schema.ts
//
// Zod validation schemas for plan management endpoints.

import { z } from "zod";

// -1 = unlimited OR positive integer
const positiveOrUnlimited = z.number().int().refine(
  (n) => n === -1 || n > 0,
  { message: "Must be -1 (unlimited) or a positive integer" },
);

export const assignPlanSchema = z
  .object({
    tier: z.enum(["basic", "pro", "premium", "custom"]),
    note: z.string().max(500).optional(),
    graceDays: z.number().int().min(0).max(90).optional(),

    // Only allowed when tier === "custom"
    customLimits: z
      .object({
        maxBanners:        positiveOrUnlimited.optional(),
        maxMenuItems:      positiveOrUnlimited.optional(),
        maxCategories:     positiveOrUnlimited.optional(),
        maxInventoryItems: positiveOrUnlimited.optional(),
        maxOrdersPerDay:   positiveOrUnlimited.optional(),
        maxTeamMembers:    positiveOrUnlimited.optional(),
      })
      .optional(),
  })
  .superRefine((data, ctx) => {
    if (data.tier !== "custom" && data.customLimits) {
      ctx.addIssue({
        code: "custom",
        message: "customLimits can only be set when tier is 'custom'",
        path: ["customLimits"],
      });
    }
  });

export const updateLimitsSchema = z.object({
  maxBanners:        positiveOrUnlimited.optional(),
  maxMenuItems:      positiveOrUnlimited.optional(),
  maxCategories:     positiveOrUnlimited.optional(),
  maxInventoryItems: positiveOrUnlimited.optional(),
  maxOrdersPerDay:   positiveOrUnlimited.optional(),
  maxTeamMembers:    positiveOrUnlimited.optional(),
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
