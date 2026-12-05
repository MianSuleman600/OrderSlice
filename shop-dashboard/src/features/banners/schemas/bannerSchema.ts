// src/features/banners/schemas/bannerSchema.ts
import { z } from 'zod';

export const LINK_TYPE_VALUES = ['menu_item', 'category', 'external', 'none'] as const;
export const DAY_VALUES       = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'] as const;
export const WEATHER_VALUES   = ['rainy', 'sunny', 'hot', 'cold'] as const;
export const CUSTOMER_VALUES  = ['all', 'new', 'returning', 'vip'] as const;

const optionalDatetime = z
  .string()
  .datetime({ message: 'Must be a valid ISO 8601 datetime' })
  .optional()
  .or(z.literal('').transform(() => undefined));

const optionalUrl = z
  .string()
  .url('Must be a valid URL (include https://)')
  .optional()
  .or(z.literal('').transform(() => undefined));

export const bannerSchema = z.object({
  title: z.string().trim().min(2, 'Title required').max(100),
  subtitle: z.string().trim().max(200).optional().or(z.literal('').transform(() => undefined)),
  imageUrl: z.string().min(1, 'Banner image is required'),
  imageAssetId: z.cuid().nullable().optional(),
  linkType: z.enum(LINK_TYPE_VALUES),
  linkId: z.string().trim().optional().or(z.literal('').transform(() => undefined)),
  externalUrl: optionalUrl,
  isActive: z.boolean(),
  priority: z.coerce.number().min(1).max(10), // Coerce handles string-to-number from Selects
  targetDays: z.array(z.enum(DAY_VALUES)).optional(),
  targetWeather: z.array(z.enum(WEATHER_VALUES)).optional(),
  targetCustomerType: z.array(z.enum(CUSTOMER_VALUES)).optional(),
  startDate: optionalDatetime,
  endDate: optionalDatetime,
  hasCountdown: z.boolean(),
  countdownEnd: optionalDatetime,
}).refine((d) => !(['menu_item', 'category'].includes(d.linkType)) || !!d.linkId, {
  message: 'Target is required', path: ['linkId']
}).refine((d) => d.linkType !== 'external' || !!d.externalUrl, {
  message: 'URL is required', path: ['externalUrl']
}).refine((d) => {
    if (!d.startDate || !d.endDate) return true;
    return new Date(d.endDate) > new Date(d.startDate);
}, { message: 'End date must be after start date', path: ['endDate'] })
.refine((d) => !d.hasCountdown || !!d.countdownEnd, {
  message: 'Countdown end required', path: ['countdownEnd']
});

// Form input shape; service layer should normalize/coerce fields before persistence.
export type BannerFormData = z.input<typeof bannerSchema>;
