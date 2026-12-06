import { z } from "zod";
import { legacyImageUrlField, mediaAssetIdField } from "../Upload/media.attach.js";

const timeRegex = /^([01]\d|2[0-3]):([0-5]\d)$/;

const optionalString = z.string().trim().optional().or(z.literal("").transform(() => undefined));

export const updateShopProfileSchema = z.object({
  shopId: z.string().uuid().optional(),
  shopName: z.string().trim().min(2).max(120).optional(),
  logoUrl: legacyImageUrlField,
  bannerUrl: legacyImageUrlField,
  logoAssetId: mediaAssetIdField,
  bannerAssetId: mediaAssetIdField,
  description: z.string().max(500).optional().or(z.literal("").transform(() => undefined)),
  addressLine1: z.string().max(180).optional().or(z.literal("").transform(() => undefined)),
  city: z.string().max(80).optional().or(z.literal("").transform(() => undefined)),
  supportPhone: z.string().max(32).optional().or(z.literal("").transform(() => undefined)),
  supportEmail: z.string().email().optional().or(z.literal("").transform(() => undefined)),
  timezone: z.string().min(1).optional(),
  openingTime: z.string().regex(timeRegex).optional(),
  closingTime: z.string().regex(timeRegex).optional(),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
  serviceRadiusKm: z.number().min(0.5).max(50).optional(),
  minOrderAmount: z.number().min(0).max(50000).optional(),
  avgPrepTimeMins: z.number().int().min(1).max(180).optional(),
  autoAcceptOrders: z.boolean().optional(),
  allowPreOrders: z.boolean().optional(),
  showInstructionChips: z.boolean().optional(),
  isOpenNow: z.boolean().optional(),
  enabledPaymentMethods: z.array(z.enum(["cash", "jazzcash", "easypaisa"])).min(1).optional(),
  autoAcceptThresholdPerHour: z.number().int().min(1).max(1000).optional(),
  maxConcurrentOrders: z.number().int().min(1).max(500).optional(),
  orderRejectionTimeoutMinutes: z.number().int().min(1).max(60).optional(),
  enableLoyaltyProgram: z.boolean().optional(),
  pointsPerRupee: z.number().min(0.01).max(1).optional(),
  pointsRedemptionThreshold: z.number().int().min(100).max(5000).optional(),
  pointsRedemptionValue: z.number().min(50).max(5000).optional(),
  loyaltyMinOrderValue: z.number().min(100).max(5000).optional(),
});

export const updateOrderIntakeSchema = z.object({
  isAcceptingOrders: z.boolean(),
});

export const updateTaxDeliverySchema = z.object({
  taxRate: z.number().min(0).max(1).optional(),
  deliveryFee: z.number().min(0).optional(),
  freeDeliveryMin: z.number().min(0).optional(),
});

export type UpdateShopProfileDTO = z.infer<typeof updateShopProfileSchema>;
export type UpdateOrderIntakeDTO = z.infer<typeof updateOrderIntakeSchema>;
export type UpdateTaxDeliveryDTO = z.infer<typeof updateTaxDeliverySchema>;
