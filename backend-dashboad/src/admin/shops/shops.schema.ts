import { z } from "zod";

export const updateShopStatusSchema = z.object({
  status: z.enum(["pending", "active", "suspended", "closed"]),
});

export const updateAdminShopSettingsSchema = z.object({
  isAcceptingOrders: z.boolean(),
});

export const shopParamsSchema = z.object({
  shopId: z.string().uuid("Invalid shop ID"),
});

export const shopsQuerySchema = z.object({
  search: z.string().trim().optional(),
  status: z.enum(["all", "pending", "active", "suspended", "closed"]).default("all"),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(200).default(50),
  sortBy: z.enum(["name", "status", "createdAt", "owner"]).default("createdAt"),
  sortOrder: z.enum(["asc", "desc"]).default("desc"),
});

export const bulkShopActionSchema = z.object({
  shopIds: z.array(z.string().uuid()).min(1).max(100),
  action: z.enum(["activate", "suspend", "close", "reopen_orders", "pause_orders"]),
});

export const updateLoyaltyConfigSchema = z.object({
  enableLoyaltyProgram:      z.boolean().optional(),
  pointsPerRupee:            z.number().min(0).max(1).optional(),
  loyaltyMinOrderValue:      z.number().min(0).optional(),
  pointsRedemptionThreshold: z.number().int().min(1).optional(),
  pointsRedemptionValue:     z.number().min(0).optional(),
});

export type UpdateShopStatusDTO = z.infer<typeof updateShopStatusSchema>;
export type UpdateAdminShopSettingsDTO = z.infer<typeof updateAdminShopSettingsSchema>;
export type ShopsQueryDTO = z.infer<typeof shopsQuerySchema>;
export type BulkShopActionDTO = z.infer<typeof bulkShopActionSchema>;
export type UpdateLoyaltyConfigDTO = z.infer<typeof updateLoyaltyConfigSchema>;