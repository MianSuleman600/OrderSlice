import { z } from 'zod';

import type { ImageData } from "@/src/components/media/AppImage";

const timeRegex = /^([01]\d|2[0-3]):([0-5]\d)$/;

// Default values for shop configuration
export const SHOP_DEFAULTS = {
  openingTime: '11:00',
  closingTime: '23:00',
  serviceRadiusKm: 8,
  timezone: 'Asia/Karachi',
  enabledPaymentMethods: ['cash'],
  autoAcceptThresholdPerHour: 50,
  maxConcurrentOrders: 10,
  orderRejectionTimeoutMinutes: 15,
  enableLoyaltyProgram: false,
  pointsPerRupee: 0.04,
  pointsRedemptionThreshold: 500,
  pointsRedemptionValue: 150,
  loyaltyMinOrderValue: 800,
  minOrderAmount: 0,
  avgPrepTimeMins: 30,
  taxRate: 0,
  deliveryFee: 50,
  freeDeliveryMin: 0,
} as const;

const shopProfileBaseSchema = z.object({
  shopId: z.string().min(1, 'shopId is required'),
  slug: z.string().nullable().optional(),
  shopName: z.string().min(2, 'Shop name is required').max(120),
  logoUrl: z.string().url('Logo must be a valid URL').optional().or(z.literal('')),
  bannerUrl: z.string().url('Banner must be a valid URL').optional().or(z.literal('')),
  logoAssetId: z.cuid().nullable().optional(),
  bannerAssetId: z.cuid().nullable().optional(),
  description: z.string().max(500).optional().or(z.literal('')),
  addressLine1: z.string().max(180).optional().or(z.literal('')),
  city: z.string().max(80).optional().or(z.literal('')),
  supportPhone: z.string().max(32).optional().or(z.literal('')),
  supportEmail: z.string().email('Email must be valid').optional().or(z.literal('')),
  timezone: z.string().min(1, 'Timezone is required').default('Asia/Karachi'),
  openingTime: z.string().regex(timeRegex, 'Opening time must be HH:mm').default('11:00'),
  closingTime: z.string().regex(timeRegex, 'Closing time must be HH:mm').default('23:00'),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
  serviceRadiusKm: z.number().min(0.5).max(50).default(8),
  autoAcceptOrders: z.boolean().default(false),
  showInstructionChips: z.boolean().default(true),
  isAcceptingOrders: z.boolean().default(true),
  ordersPausedAt: z.string().nullable().optional(),
  // Payment settings
  enabledPaymentMethods: z.array(z.enum(['cash', 'jazzcash', 'easypaisa'])).default(['cash']),
  // Advanced order settings
  autoAcceptThresholdPerHour: z.number().min(1).max(1000).default(50),
  maxConcurrentOrders: z.number().min(1).max(500).default(10),
  orderRejectionTimeoutMinutes: z.number().min(1).max(60).default(15),
  // Loyalty program settings (economically sustainable for small shops)
  enableLoyaltyProgram: z.boolean().default(false),
  pointsPerRupee: z.number().min(0.01).max(1.0).default(0.04),
  pointsRedemptionThreshold: z.number().min(100).max(5000).default(500),
  pointsRedemptionValue: z.number().min(50).max(5000).default(150),
  loyaltyMinOrderValue: z.number().min(100).max(5000).default(800),
  minOrderAmount: z.number().min(0).max(50000).default(0),
  avgPrepTimeMins: z.number().int().min(1).max(180).default(30),
  taxRate: z.number().min(0).max(1).default(0),
  deliveryFee: z.number().min(0).default(50),
  freeDeliveryMin: z.number().min(0).default(0),
  updatedAt: z.string().optional(),
});

const timeValidationRefine = (data: { openingTime?: string; closingTime?: string }) => {
  if (!data.openingTime || !data.closingTime) return true;
  return data.closingTime > data.openingTime;
};

export const shopProfileSchema = shopProfileBaseSchema
  .refine(timeValidationRefine, {
    message: 'Closing time must be after opening time',
    path: ['closingTime'],
  });

export const updateShopProfileSchema = shopProfileBaseSchema
  .omit({ updatedAt: true, isAcceptingOrders: true, ordersPausedAt: true })
  .partial()
  .extend({
    shopId: z.string().min(1, 'shopId is required'),
  })
  .refine(timeValidationRefine, {
    message: 'Closing time must be after opening time',
    path: ['closingTime'],
  });

export const getShopProfileQuerySchema = z.object({
  shopId: z.string().min(1, 'shopId is required'),
});

export type ShopProfilePayload = z.infer<typeof shopProfileSchema> & { logo?: ImageData; banner?: ImageData };
export type UpdateShopProfilePayload = z.infer<typeof updateShopProfileSchema>;
export type TaxDeliveryPayload = {
  taxRate: number;
  deliveryFee: number;
  freeDeliveryMin: number;
};
