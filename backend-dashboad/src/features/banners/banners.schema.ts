import { z } from "zod";
import { legacyImageUrlField, mediaAssetIdField } from "../Upload/media.attach.js";

export const bannerLinkTypeValues = [
  "menu_item",
  "category",
  "external",
  "none",
] as const;

export const dayOfWeekValues = [
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
  "sunday",
] as const;

export const weatherConditionValues = ["rainy", "sunny", "hot", "cold"] as const;
export const customerTypeValues = ["all", "new", "returning", "vip"] as const;

const optionalTrimmedString = z
  .string()
  .trim()
  .min(1)
  .optional()
  .or(z.literal("").transform(() => undefined));

const optionalUrl = z
  .string()
  .url()
  .optional()
  .or(z.literal("").transform(() => undefined));

const optionalDatetime = z
  .coerce
  .date()
  .optional()
  .or(z.literal("").transform(() => undefined));

const optionalQueryBoolean = z.preprocess(
  (value) => (value === undefined ? undefined : value),
  z.coerce.boolean().optional()
);

const bannerSchemaBase = z.object({
  shopId: z.string().uuid(),
  title: z.string().trim().min(2).max(100),
  subtitle: z.string().trim().max(200).optional().or(z.literal("").transform(() => undefined)),
  imageUrl: legacyImageUrlField,
  imageAssetId: mediaAssetIdField,
  linkType: z.enum(bannerLinkTypeValues),
  linkId: optionalTrimmedString,
  externalUrl: optionalUrl,
  isActive: z.boolean(),
  priority: z.coerce.number().int().min(1).max(10).default(1),
  targetDays: z.array(z.enum(dayOfWeekValues)).optional().default([]),
  targetWeather: z.array(z.enum(weatherConditionValues)).optional().default([]),
  targetCustomerType: z.array(z.enum(customerTypeValues)).optional().default([]),
  startDate: optionalDatetime,
  endDate: optionalDatetime,
  hasCountdown: z.boolean().default(false),
  countdownEnd: optionalDatetime,
});

const updateBannerSchemaBase = bannerSchemaBase
  .omit({ shopId: true })
  .partial();

export const createBannerSchema = bannerSchemaBase
  .refine((data) => !["menu_item", "category"].includes(data.linkType) || !!data.linkId, {
    message: "Target is required",
    path: ["linkId"],
  })
  .refine((data) => data.linkType !== "external" || !!data.externalUrl, {
    message: "URL is required",
    path: ["externalUrl"],
  })
  .refine((data) => !data.startDate || !data.endDate || data.endDate > data.startDate, {
    message: "End date must be after start date",
    path: ["endDate"],
  })
  .refine((data) => !data.hasCountdown || !!data.countdownEnd, {
    message: "Countdown end required",
    path: ["countdownEnd"],
  });

export const updateBannerSchema = updateBannerSchemaBase
  .refine((data) => !["menu_item", "category"].includes(data.linkType ?? "none") || !!data.linkId, {
    message: "Target is required",
    path: ["linkId"],
  })
  .refine((data) => (data.linkType ?? "none") !== "external" || !!data.externalUrl, {
    message: "URL is required",
    path: ["externalUrl"],
  })
  .refine((data) => !data.startDate || !data.endDate || data.endDate > data.startDate, {
    message: "End date must be after start date",
    path: ["endDate"],
  })
  .refine((data) => !data.hasCountdown || !!data.countdownEnd, {
    message: "Countdown end required",
    path: ["countdownEnd"],
  });

export const getBannersQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  isActive: optionalQueryBoolean,
  linkType: z.enum(bannerLinkTypeValues).optional(),
  sortBy: z.enum(["priority", "createdAt", "updatedAt", "title"]).default("priority"),
  sortOrder: z.enum(["asc", "desc"]).default("desc"),
});

export type CreateBannerDTO = z.infer<typeof createBannerSchema>;
export type UpdateBannerDTO = z.infer<typeof updateBannerSchema>;
export type GetBannersQueryDTO = z.infer<typeof getBannersQuerySchema>;
