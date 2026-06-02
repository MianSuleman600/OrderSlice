// src/features/banners/banners.service.ts
//
// Business logic layer — delegates DB access to the repository.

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
    imageUrl: data.imageUrl,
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
  linkId?: string | null
) {
  if (!linkId || linkType === "external" || linkType === "none") return;

  if (linkType === "menu_item") {
    const item = await BannersRepository.findMenuItemById(shopId, linkId);
    if (!item) throw new AppError("Linked menu item not found", 404);
  }

  if (linkType === "category") {
    const category = await BannersRepository.findCategoryById(shopId, linkId);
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

    return prisma.$transaction(async (tx) => {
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

      return tx.banner.create({ data: buildBannerData(data) as any });
    });
  }

  async getBanners(shopId: string, query: GetBannersQueryDTO) {
    const { search, isActive, linkType, sortBy, sortOrder } = query;

    const where: Record<string, unknown> = {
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

    const orderBy =
      sortBy === "priority"
        ? [{ priority: sortOrder }, { updatedAt: "desc" }]
        : [{ [sortBy]: sortOrder }, { updatedAt: "desc" }];

    return BannersRepository.findMany(where as any, orderBy as any);
  }

  async getBannerById(shopId: string, bannerId: string) {
    const banner = await BannersRepository.findById(shopId, bannerId);
    if (!banner) throw new AppError("Banner not found", 404);
    return banner;
  }

  async updateBanner(shopId: string, bannerId: string, data: UpdateBannerDTO) {
    const existing = await BannersRepository.findById(shopId, bannerId);
    if (!existing) throw new AppError("Banner not found", 404);

    const parsed = createBannerSchema.parse({
      shopId,
      title: data.title ?? existing.title,
      subtitle: data.subtitle ?? existing.subtitle ?? undefined,
      imageUrl: data.imageUrl ?? existing.imageUrl,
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

    await assertLinkTargetExists(parsed.shopId, parsed.linkType, parsed.linkId);

    // Enforce the active-banner cap when activating a previously-inactive banner.
    if (parsed.isActive && !existing.isActive) {
      const activeCount = await prisma.banner.count({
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

    return BannersRepository.update(bannerId, buildBannerData(parsed) as any);
  }

  async deleteBanner(shopId: string, bannerId: string) {
    const result = await BannersRepository.deleteByShop(shopId, bannerId);
    if (result.count === 0) throw new AppError("Banner not found", 404);
    return true;
  }
}

export default new BannersService();
