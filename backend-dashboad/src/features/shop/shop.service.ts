// src/features/shop/shop.service.ts
//
// Business logic layer — delegates DB access to the repository.

import { lockMediaTarget, resolveMediaChange, scheduleRelease } from "../Upload/media.attach.js";
import { describeImage } from "../Upload/media.view.js";
import { prisma } from "../../config/prisma.js";
import { ShopRepository } from "./shop.repository.js";
import { AppError } from "../../utils/AppError.js";
import type { UpdateOrderIntakeDTO, UpdateShopProfileDTO, UpdateTaxDeliveryDTO } from "./shop.schema.js";
import { getCurrentMinutesInTimezone } from "../../utils/time.utils.js";
import { getIO } from "../../core/realtime/socketServer.js";
import { invalidateCache } from "../../middleware/responseCache.js";

const DEFAULT_OPENING_MINUTES = 11 * 60;
const DEFAULT_CLOSING_MINUTES = 23 * 60;
const DEFAULT_PAYMENT_METHODS = ["cash"] as const;

function normalizePaymentMethods(value: unknown): string[] {
  if (!Array.isArray(value)) return [...DEFAULT_PAYMENT_METHODS];

  const allGateways = ["jazzcash", "easypaisa"];
  const result: string[] = [];

  for (const method of value) {
    if (typeof method !== "string") continue;
    if (method === "cash") { result.push("cash"); }
    else if (method === "online") { result.push(...allGateways); }
    else if (allGateways.includes(method)) { result.push(method); }
  }

  return result.length > 0 ? [...new Set(result)] : [...DEFAULT_PAYMENT_METHODS];
}

function minutesToTime(value: number | null | undefined, fallback: number) {
  const minutes = value ?? fallback;
  const hours = Math.floor(minutes / 60)
    .toString()
    .padStart(2, "0");
  const mins = (minutes % 60).toString().padStart(2, "0");
  return `${hours}:${mins}`;
}

function timeToMinutes(value: string | undefined, fallback: number) {
  if (!value) return fallback;

  const [hoursPart = "", minutesPart = ""] = value.split(":");
  const hours = Number(hoursPart);
  const minutes = Number(minutesPart);

  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return fallback;
  return hours * 60 + minutes;
}

function resolveIsOpenNow(
  openingMinutes: number | null | undefined,
  closingMinutes: number | null | undefined,
  timezone: string = "Asia/Karachi"
) {
  if (openingMinutes == null || closingMinutes == null) return true;

  const currentMinutes = getCurrentMinutesInTimezone(timezone);
  const open = openingMinutes;
  const close = closingMinutes;

  if (open === close) return true;
  if (open < close) return currentMinutes >= open && currentMinutes < close;
  return currentMinutes >= open || currentMinutes < close;
}

class ShopService {
  async getProfile(shopId: string) {
    const shop = await ShopRepository.findById(shopId);

    if (!shop) throw new AppError("Shop not found", 404);

    return {
      shopId: shop.id,
      slug: shop.profile?.slug ?? null,
      shopName: shop.profile?.shopName ?? shop.lead?.shopName ?? "My Shop",
      isAcceptingOrders: shop.isAcceptingOrders,
      ordersPausedAt: shop.ordersPausedAt?.toISOString() ?? null,
      logoUrl: shop.profile?.logoUrl ?? "",
      bannerUrl: shop.profile?.bannerUrl ?? "",
      logoAssetId: shop.profile?.logoAssetId ?? null,
      bannerAssetId: shop.profile?.bannerAssetId ?? null,
      logo: describeImage(shop.profile?.logoUrl, shop.profile?.logoAsset),
      banner: describeImage(shop.profile?.bannerUrl, shop.profile?.bannerAsset),
      description: shop.profile?.description ?? "",
      addressLine1: shop.profile?.addressLine1 ?? "",
      city: shop.profile?.city ?? "",
      supportPhone: shop.profile?.supportPhone ?? "",
      supportEmail: shop.profile?.supportEmail ?? "",
      timezone: shop.settings?.timezone ?? "Asia/Karachi",
      openingTime: minutesToTime(shop.settings?.openingMinutes, DEFAULT_OPENING_MINUTES),
      closingTime: minutesToTime(shop.settings?.closingMinutes, DEFAULT_CLOSING_MINUTES),
      latitude: shop.settings?.latitude ?? undefined,
      longitude: shop.settings?.longitude ?? undefined,
      serviceRadiusKm: shop.settings?.serviceRadiusKm ?? 8,
      minOrderAmount: shop.settings?.minOrderAmount ?? 0,
      avgPrepTimeMins: shop.settings?.avgPrepTimeMins ?? 30,
      autoAcceptOrders: shop.settings?.autoAcceptOrders ?? false,
      allowPreOrders: shop.settings?.allowPreOrders ?? false,
      showInstructionChips: shop.settings?.showInstructionChips ?? true,
      enabledPaymentMethods: normalizePaymentMethods(shop.settings?.enabledPaymentMethods),
      autoAcceptThresholdPerHour: shop.settings?.autoAcceptThresholdPerHour ?? 50,
      maxConcurrentOrders: shop.settings?.maxConcurrentOrders ?? 10,
      orderRejectionTimeoutMinutes: shop.settings?.orderRejectionTimeoutMinutes ?? 15,
      enableLoyaltyProgram: shop.settings?.enableLoyaltyProgram ?? false,
      pointsPerRupee: shop.settings?.pointsPerRupee ?? 0.04,
      pointsRedemptionThreshold: shop.settings?.pointsRedemptionThreshold ?? 500,
      pointsRedemptionValue: shop.settings?.pointsRedemptionValue ?? 150,
      loyaltyMinOrderValue: shop.settings?.loyaltyMinOrderValue ?? 800,
      taxRate: shop.settings?.taxRate ?? 0,
      deliveryFee: shop.settings?.deliveryFee ?? 50,
      freeDeliveryMin: shop.settings?.freeDeliveryMin ?? 0,
      isOpenNow: resolveIsOpenNow(shop.settings?.openingMinutes, shop.settings?.closingMinutes, shop.settings?.timezone),
      updatedAt: (shop.profile?.updatedAt ?? shop.updatedAt).toISOString(),
    };
  }

  async updateOrderIntake(shopId: string, data: UpdateOrderIntakeDTO) {
    const shop = await ShopRepository.findByIdSelect(shopId);
    if (!shop) throw new AppError("Shop not found", 404);

    await ShopRepository.updateOrderIntake(shopId, data.isAcceptingOrders);

    const profile = await this.getProfile(shopId);

    // Purge customer-facing shop listing/detail caches — accepting-orders status is shown live.
    void invalidateCache(`http-cache:/api/v1/customer/shops*`);

    getIO().to(`shop:${shopId}`).emit('shop:settings', {
      payload: {
        isAcceptingOrders: profile.isAcceptingOrders,
        ordersPausedAt: profile.ordersPausedAt,
      },
    });

    return profile;
  }

  async getTaxDeliverySettings(shopId: string) {
    const shop = await ShopRepository.findById(shopId);
    if (!shop) throw new AppError("Shop not found", 404);

    return {
      taxRate: shop.settings?.taxRate ?? 0,
      deliveryFee: shop.settings?.deliveryFee ?? 50,
      freeDeliveryMin: shop.settings?.freeDeliveryMin ?? 0,
    };
  }

  async updateTaxDeliverySettings(shopId: string, data: UpdateTaxDeliveryDTO) {
    const shop = await ShopRepository.findByIdSelect(shopId);
    if (!shop) throw new AppError("Shop not found", 404);

    const updateData: Record<string, unknown> = {};
    if (data.taxRate !== undefined) updateData.taxRate = data.taxRate;
    if (data.deliveryFee !== undefined) updateData.deliveryFee = data.deliveryFee;
    if (data.freeDeliveryMin !== undefined) updateData.freeDeliveryMin = data.freeDeliveryMin;

    await prisma.shopSettings.upsert({
      where: { shopId },
      update: updateData,
      create: {
        shopId,
        taxRate: data.taxRate ?? 0,
        deliveryFee: data.deliveryFee ?? 50,
        freeDeliveryMin: data.freeDeliveryMin ?? 0,
      },
    });

    void invalidateCache(`http-cache:/api/v1/customer/shops*`);

    return this.getTaxDeliverySettings(shopId);
  }

  async updateProfile(shopId: string, data: UpdateShopProfileDTO) {
    const shop = await ShopRepository.findByIdSelect(shopId);
    if (!shop) throw new AppError("Shop not found", 404);

    const released = await ShopRepository.transaction(async tx => {
      if (data.logoAssetId !== undefined || data.bannerAssetId !== undefined || data.logoUrl !== undefined || data.bannerUrl !== undefined) {
        await lockMediaTarget(tx, `shop-branding:${shopId}`);
      }
      const owner = { ownerType: "SHOP" as const, ownerId: shopId, allowedFolders: ["shop-branding"] };
      const current = await tx.shopProfile.findUnique({ where: { shopId } });
      const logo = await resolveMediaChange(tx, owner, { imageAssetId: data.logoAssetId, imageUrl: data.logoUrl }, {
        imageAssetId: current?.logoAssetId, imageUrl: current?.logoUrl,
      });
      const banner = await resolveMediaChange(tx, owner, { imageAssetId: data.bannerAssetId, imageUrl: data.bannerUrl }, {
        imageAssetId: current?.bannerAssetId, imageUrl: current?.bannerUrl,
      });
      const images = {
        logoAssetId: logo.fields.imageAssetId,
        logoUrl: logo.fields.imageUrl,
        bannerAssetId: banner.fields.imageAssetId,
        bannerUrl: banner.fields.imageUrl,
      };

      await ShopRepository.upsertProfile(
        tx,
        shopId,
        {
          ...(data.shopName !== undefined ? { shopName: data.shopName } : {}),
          ...images,
          ...(data.description !== undefined ? { description: data.description ?? null } : {}),
          ...(data.addressLine1 !== undefined ? { addressLine1: data.addressLine1 ?? null } : {}),
          ...(data.city !== undefined ? { city: data.city ?? null } : {}),
          ...(data.supportPhone !== undefined ? { supportPhone: data.supportPhone ?? null } : {}),
          ...(data.supportEmail !== undefined ? { supportEmail: data.supportEmail ?? null } : {}),
        },
        {
          shopName: data.shopName ?? "My Shop",
          ...images,
          description: data.description ?? null,
          addressLine1: data.addressLine1 ?? null,
          city: data.city ?? null,
          supportPhone: data.supportPhone ?? null,
          supportEmail: data.supportEmail ?? null,
        },
      );

      await ShopRepository.upsertSettings(
        tx,
        shopId,
        {
          ...(data.timezone !== undefined ? { timezone: data.timezone } : {}),
          ...(data.latitude !== undefined ? { latitude: data.latitude } : {}),
          ...(data.longitude !== undefined ? { longitude: data.longitude } : {}),
          ...(data.serviceRadiusKm !== undefined ? { serviceRadiusKm: data.serviceRadiusKm } : {}),
          ...(data.minOrderAmount !== undefined ? { minOrderAmount: data.minOrderAmount } : {}),
          ...(data.avgPrepTimeMins !== undefined ? { avgPrepTimeMins: data.avgPrepTimeMins } : {}),
          ...(data.autoAcceptOrders !== undefined ? { autoAcceptOrders: data.autoAcceptOrders } : {}),
          ...(data.allowPreOrders !== undefined ? { allowPreOrders: data.allowPreOrders } : {}),
          ...(data.showInstructionChips !== undefined ? { showInstructionChips: data.showInstructionChips } : {}),
          ...(data.enabledPaymentMethods !== undefined ? { enabledPaymentMethods: data.enabledPaymentMethods } : {}),
          ...(data.autoAcceptThresholdPerHour !== undefined
            ? { autoAcceptThresholdPerHour: data.autoAcceptThresholdPerHour }
            : {}),
          ...(data.maxConcurrentOrders !== undefined ? { maxConcurrentOrders: data.maxConcurrentOrders } : {}),
          ...(data.orderRejectionTimeoutMinutes !== undefined
            ? { orderRejectionTimeoutMinutes: data.orderRejectionTimeoutMinutes }
            : {}),
          ...(data.enableLoyaltyProgram !== undefined ? { enableLoyaltyProgram: data.enableLoyaltyProgram } : {}),
          ...(data.pointsPerRupee !== undefined ? { pointsPerRupee: data.pointsPerRupee } : {}),
          ...(data.pointsRedemptionThreshold !== undefined
            ? { pointsRedemptionThreshold: data.pointsRedemptionThreshold }
            : {}),
          ...(data.pointsRedemptionValue !== undefined ? { pointsRedemptionValue: data.pointsRedemptionValue } : {}),
          ...(data.loyaltyMinOrderValue !== undefined ? { loyaltyMinOrderValue: data.loyaltyMinOrderValue } : {}),
          ...(data.openingTime !== undefined
            ? { openingMinutes: timeToMinutes(data.openingTime, DEFAULT_OPENING_MINUTES) }
            : {}),
          ...(data.closingTime !== undefined
            ? { closingMinutes: timeToMinutes(data.closingTime, DEFAULT_CLOSING_MINUTES) }
            : {}),
        },
        {
          timezone: data.timezone ?? "Asia/Karachi",
          latitude: data.latitude ?? null,
          longitude: data.longitude ?? null,
          serviceRadiusKm: data.serviceRadiusKm ?? 8,
          minOrderAmount: data.minOrderAmount ?? 0,
          avgPrepTimeMins: data.avgPrepTimeMins ?? 30,
          autoAcceptOrders: data.autoAcceptOrders ?? false,
          allowPreOrders: data.allowPreOrders ?? false,
          showInstructionChips: data.showInstructionChips ?? true,
          enabledPaymentMethods: data.enabledPaymentMethods ?? [...DEFAULT_PAYMENT_METHODS],
          autoAcceptThresholdPerHour: data.autoAcceptThresholdPerHour ?? 50,
          maxConcurrentOrders: data.maxConcurrentOrders ?? 10,
          orderRejectionTimeoutMinutes: data.orderRejectionTimeoutMinutes ?? 15,
          enableLoyaltyProgram: data.enableLoyaltyProgram ?? false,
          pointsPerRupee: data.pointsPerRupee ?? 0.04,
          pointsRedemptionThreshold: data.pointsRedemptionThreshold ?? 500,
          pointsRedemptionValue: data.pointsRedemptionValue ?? 150,
          loyaltyMinOrderValue: data.loyaltyMinOrderValue ?? 800,
          openingMinutes: timeToMinutes(data.openingTime, DEFAULT_OPENING_MINUTES),
          closingMinutes: timeToMinutes(data.closingTime, DEFAULT_CLOSING_MINUTES),
        },
      );
      return new Set([logo.released, banner.released]);
    });
    for (const assetId of released) await scheduleRelease(assetId);

    // Purge cached shop listing + detail so customers see fresh data immediately.
    void invalidateCache(`http-cache:/api/v1/customer/shops*`);

    return this.getProfile(shopId);
  }
}

export default new ShopService();
