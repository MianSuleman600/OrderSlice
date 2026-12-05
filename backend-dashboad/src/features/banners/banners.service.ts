// src/features/banners/banners.service.ts
//
// Business logic layer — delegates DB access to the repository.

import type { Prisma } from "../../../generated/prisma/client.js";
import { lockMediaTarget, resolveMediaChange, scheduleRelease } from "../Upload/media.attach.js";
import { withImage } from "../Upload/media.view.js";
import { invalidateCache } from "../../middleware/responseCache.js";
import { BannersRepository } from "./banners.repository.js";
import { AppError } from "../../utils/AppError.js";
import {
  createBannerSchema,
  type CreateBannerDTO,
  type GetBannersQueryDTO,
  type UpdateBannerDTO,
} from "./banners.schema.js";

type BannerLinkType = "menu_item" | "category" | "external" | "none";

function buildBannerData(data: CreateBannerDTO) {
  return {
    shopId: data.shopId,
    title: data.title,
    subtitle: data.subtitle ?? null,
    linkType: data.linkType,
    linkId:
      data.linkType === "menu_item" || data.linkType === "category"
        ? data.linkId ?? null
        : null,
    externalUrl: data.linkType === "external" ? data.externalUrl ?? null : null,
    isActive: data.isActive,
    priority: data.priority,
    targetDays: data.targetDays ?? [],
    targetWeather: data.targetWeather ?? [],
    targetCustomerType: data.targetCustomerType ?? [],
    startDate: data.startDate ?? null,
    endDate: data.endDate ?? null,
    hasCountdown: data.hasCountdown,
    countdownEnd: data.hasCountdown ? data.countdownEnd ?? null : null,
  };
}

async function assertLinkTargetExists(
  shopId: string,
  linkType: BannerLinkType,
  linkId?: string | null,
  tx?: Prisma.TransactionClient,
) {
  if (!linkId || linkType === "external" || linkType === "none") return;

  if (linkType === "menu_item") {
    const item = await BannersRepository.findMenuItemById(shopId, linkId, tx);
    if (!item) throw new AppError("Linked menu item not found", 404);
  }

  if (linkType === "category") {
    const category = await BannersRepository.findCategoryById(shopId, linkId, tx);
    if (!category) throw new AppError("Linked category not found", 404);
  }
}

import { QuotaService } from "../../services/quota.service.js";
import { prisma } from "../../config/prisma.js";

/** Max simultaneously-active banners per shop (mirrors the dashboard UI cap). */
const MAX_ACTIVE_BANNERS = 3;

class BannersService {
  async createBanner(data: CreateBannerDTO) {
    await assertLinkTargetExists(data.shopId, data.linkType, data.linkId);

    const banner = await prisma.$transaction(async (tx) => {
      const currentCount = await tx.banner.count({ where: { shopId: data.shopId } });
      await QuotaService.assertWithinQuota(data.shopId, "banners", currentCount, tx);

      if (data.isActive) {
        const activeCount = await tx.banner.count({
          where: { shopId: data.shopId, isActive: true },
        });
        if (activeCount >= MAX_ACTIVE_BANNERS) {
          throw new AppError(
            `You can have at most ${MAX_ACTIVE_BANNERS} active banners. Deactivate one first.`,
            400,
            "ACTIVE_BANNER_LIMIT",
          );
        }
      }

      const media = await resolveMediaChange(tx, { ownerType: "SHOP", ownerId: data.shopId, allowedFolders: ["banners"] }, data);
      if (!media.fields.imageUrl) throw new AppError("Choose an uploaded banner image.", 422, "ASSET_REQUIRED");
      return tx.banner.create({
        data: { ...buildBannerData(data), ...media.fields, imageUrl: media.fields.imageUrl },
        include: { imageAsset: true },
      });
    });
    void invalidateCache(`http-cache:/api/v1/customer/shops/${data.shopId}*`);
    return withImage(banner);
  }

  async getBanners(shopId: string, query: GetBannersQueryDTO) {
    const { search, isActive, linkType, sortBy, sortOrder } = query;

    const where: Prisma.BannerWhereInput = {
      shopId,
      ...(isActive !== undefined ? { isActive } : {}),
      ...(linkType ? { linkType } : {}),
      ...(search
        ? {
            OR: [
              { title: { contains: search, mode: "insensitive" } },
              { subtitle: { contains: search, mode: "insensitive" } },
            ],
          }
        : {}),
    };

    const orderBy: Prisma.BannerOrderByWithRelationInput[] =
      sortBy === "priority"
        ? [{ priority: sortOrder }, { updatedAt: "desc" }]
        : [{ [sortBy]: sortOrder }, { updatedAt: "desc" }];

    return (await BannersRepository.findMany(where, orderBy)).map(withImage);
  }

  async getBannerById(shopId: string, bannerId: string) {
    const banner = await BannersRepository.findById(shopId, bannerId);
    if (!banner) throw new AppError("Banner not found", 404);
    return withImage(banner);
  }

  async updateBanner(shopId: string, bannerId: string, data: UpdateBannerDTO) {
    const result = await prisma.$transaction(async tx => {
      if (data.imageAssetId !== undefined || data.imageUrl !== undefined) await lockMediaTarget(tx, `banner:${bannerId}`);
      const existing = await tx.banner.findFirst({ where: { id: bannerId, shopId } });
      if (!existing) throw new AppError("Banner not found", 404);

      const parsed = createBannerSchema.parse({
        shopId,
        title: data.title ?? existing.title,
        subtitle: data.subtitle ?? existing.subtitle ?? undefined,
        linkType: data.linkType ?? existing.linkType,
        linkId: data.linkId ?? existing.linkId ?? undefined,
        externalUrl: data.externalUrl ?? existing.externalUrl ?? undefined,
        isActive: data.isActive ?? existing.isActive,
        priority: data.priority ?? existing.priority,
        targetDays: data.targetDays ?? existing.targetDays,
        targetWeather: data.targetWeather ?? existing.targetWeather,
        targetCustomerType: data.targetCustomerType ?? existing.targetCustomerType,
        startDate: data.startDate ?? existing.startDate ?? undefined,
        endDate: data.endDate ?? existing.endDate ?? undefined,
        hasCountdown: data.hasCountdown ?? existing.hasCountdown,
        countdownEnd: data.countdownEnd ?? existing.countdownEnd ?? undefined,
      });

      await assertLinkTargetExists(parsed.shopId, parsed.linkType, parsed.linkId, tx);

      // Enforce the active-banner cap when activating a previously-inactive banner.
      if (parsed.isActive && !existing.isActive) {
        const activeCount = await tx.banner.count({
          where: { shopId, isActive: true, id: { not: bannerId } },
        });
        if (activeCount >= MAX_ACTIVE_BANNERS) {
          throw new AppError(
            `You can have at most ${MAX_ACTIVE_BANNERS} active banners. Deactivate one first.`,
            400,
            "ACTIVE_BANNER_LIMIT",
          );
        }
      }

      const media = await resolveMediaChange(tx, { ownerType: "SHOP", ownerId: shopId, allowedFolders: ["banners"] }, data, existing);
      if (media.fields.imageUrl === null) throw new AppError("A banner must have an image.", 422, "ASSET_REQUIRED");
      const banner = await tx.banner.update({
        where: { id: bannerId, shopId },
        data: { ...buildBannerData(parsed), ...media.fields, imageUrl: media.fields.imageUrl ?? existing.imageUrl },
        include: { imageAsset: true },
      });
      return { banner: withImage(banner), released: media.released };
    });
    await scheduleRelease(result.released);
    void invalidateCache(`http-cache:/api/v1/customer/shops/${shopId}*`);
    return result.banner;
  }

  async deleteBanner(shopId: string, bannerId: string) {
    const banner = await BannersRepository.deleteByShop(shopId, bannerId).catch(error => {
      if (error?.code === "P2025") throw new AppError("Banner not found", 404);
      throw error;
    });
    await scheduleRelease(banner.imageAssetId);
    void invalidateCache("http-cache:/api/v1/customer/shops/" + shopId + "*");
    return true;
  }
}

export default new BannersService();
