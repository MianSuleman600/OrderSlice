import { AdminShopsRepository } from "./shops.repository.js";
import { AppError } from "../../utils/AppError.js";
import { QuotaService } from "../../services/quota.service.js";
import type { UpdateAdminShopSettingsDTO, UpdateShopStatusDTO, ShopsQueryDTO, BulkShopActionDTO, UpdateLoyaltyConfigDTO } from "./shops.schema.js";
import { prisma } from "../../config/prisma.js";
import type { Prisma } from "../../../generated/prisma/client.js";

function mapShop(shop: {
  id: string;
  status: string;
  isAcceptingOrders: boolean;
  ordersPausedAt: Date | null;
  createdAt: Date;
  profile: { shopName: string | null } | null;
  owner: { fullName: string | null; user: { email: string } };
}) {
  return {
    id: shop.id,
    name: shop.profile?.shopName ?? "Unnamed shop",
    status: shop.status,
    isAcceptingOrders: shop.isAcceptingOrders,
    ordersPausedAt: shop.ordersPausedAt?.toISOString() ?? null,
    owner: {
      fullName: shop.owner.fullName ?? "Unknown owner",
      email: shop.owner.user.email,
    },
    createdAt: shop.createdAt.toISOString(),
  };
}

class AdminShopsService {
  async listShops(query: ShopsQueryDTO) {
    const where: Prisma.ShopWhereInput = { deletedAt: null };
    if (query.status !== "all") {
      where.status = query.status as any;
    }
    if (query.search) {
      const search = query.search.toLowerCase();
      where.OR = [
        { profile: { shopName: { contains: search, mode: "insensitive" } } },
        { owner: { fullName: { contains: search, mode: "insensitive" } } },
        { owner: { user: { email: { contains: search, mode: "insensitive" } } } },
      ];
    }

    const orderBy: Prisma.ShopOrderByWithRelationInput = {};
    if (query.sortBy === "name") {
      orderBy.profile = { shopName: query.sortOrder };
    } else if (query.sortBy === "owner") {
      orderBy.owner = { fullName: query.sortOrder };
    } else {
      orderBy[query.sortBy] = query.sortOrder;
    }

    const skip = (query.page - 1) * query.limit;
    const { shops, total } = await AdminShopsRepository.findManyPaginated({
      skip, take: query.limit, where, orderBy,
    });

    return {
      shops: shops.map(mapShop),
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.ceil(total / query.limit),
      },
    };
  }

  async getShopById(shopId: string) {
    const shop = await AdminShopsRepository.findByIdFull(shopId);
    if (!shop) throw new AppError("Shop not found", 404);

    const effectivePlan = await QuotaService.getEffectivePlan(shopId);
    const usageSummary = await QuotaService.getUsageSummary(shopId);

    return {
      id: shop.id,
      name: shop.profile?.shopName ?? "Unnamed shop",
      status: shop.status,
      isAcceptingOrders: shop.isAcceptingOrders,
      ordersPausedAt: shop.ordersPausedAt?.toISOString() ?? null,
      createdAt: shop.createdAt.toISOString(),
      owner: {
        fullName: shop.owner.fullName ?? "Unknown owner",
        email: shop.owner.user.email,
      },
      profile: shop.profile ? {
        shopName: shop.profile.shopName,
        slug: shop.profile.slug,
        logoUrl: shop.profile.logoUrl,
        bannerUrl: shop.profile.bannerUrl,
        city: shop.profile.city,
        supportPhone: shop.profile.supportPhone,
        supportEmail: shop.profile.supportEmail,
        description: shop.profile.description,
        cuisineType: shop.profile.cuisineType,
        avgRating: shop.profile.avgRating,
        totalReviews: shop.profile.totalReviews,
      } : null,
      settings: shop.settings ? {
        timezone: shop.settings.timezone,
        autoAcceptOrders: shop.settings.autoAcceptOrders,
        avgPrepTimeMins: shop.settings.avgPrepTimeMins,
        minOrderAmount: shop.settings.minOrderAmount,
        maxConcurrentOrders: shop.settings.maxConcurrentOrders,
      } : null,
      subscription: shop.subscription ? {
        planTier: shop.subscription.planId,
        status: shop.subscription.status,
        orderCount: shop.subscription.orderCount,
        billingCycleStart: shop.subscription.billingCycleStart.toISOString(),
        effectiveLimits: {
          maxBanners:        effectivePlan.maxBanners,
          maxMenuItems:      effectivePlan.maxMenuItems,
          maxCategories:     effectivePlan.maxCategories,
          maxInventoryItems: effectivePlan.maxInventoryItems,
          maxOrdersPerDay:   effectivePlan.maxOrdersPerDay,
          maxTeamMembers:    effectivePlan.maxTeamMembers,
        },
        effectiveFeatures: {
          pushNotifications: effectivePlan.pushNotifications,
          onlinePayments:    effectivePlan.onlinePayments,
          advancedReports:   effectivePlan.advancedReports,
          loyaltyProgram:    effectivePlan.loyaltyProgram,
        },
        overrideLimits: {
          maxBanners:        shop.subscription.maxBanners,
          maxMenuItems:      shop.subscription.maxMenuItems,
          maxCategories:     shop.subscription.maxCategories,
          maxInventoryItems: shop.subscription.maxInventoryItems,
          maxOrdersPerDay:   shop.subscription.maxOrdersPerDay,
          maxTeamMembers:    shop.subscription.maxTeamMembers,
        },
        overrideFeatures: {
          featurePushNotifications: shop.subscription.featurePushNotifications,
          featureOnlinePayments:    shop.subscription.featureOnlinePayments,
          featureAdvancedReports:   shop.subscription.featureAdvancedReports,
          featureLoyaltyProgram:    shop.subscription.featureLoyaltyProgram,
        },
      } : null,
      usage: usageSummary.usage,
      counts: shop._count,
      planHistory: shop.PlanHistory.map((h: any) => ({
        id: h.id,
        fromTier: h.fromTier,
        toTier: h.toTier,
        reason: h.reason,
        note: h.note,
        createdAt: h.createdAt.toISOString(),
      })),
    };
  }

  async updateShopStatus(shopId: string, data: UpdateShopStatusDTO) {
    const existing = await AdminShopsRepository.findById(shopId);
    if (!existing) throw new AppError("Shop not found", 404);

    const shop = await AdminShopsRepository.updateStatus(shopId, data.status);
    return mapShop(shop);
  }

  async updateShopOrderIntake(shopId: string, data: UpdateAdminShopSettingsDTO) {
    const existing = await AdminShopsRepository.findById(shopId);
    if (!existing) throw new AppError("Shop not found", 404);

    const shop = await AdminShopsRepository.updateOrderIntake(shopId, data.isAcceptingOrders);

    return mapShop(shop);
  }

  async getLoyaltyConfig(shopId: string) {
    const settings = await prisma.shopSettings.findUnique({
      where: { shopId },
      select: {
        enableLoyaltyProgram:      true,
        pointsPerRupee:            true,
        loyaltyMinOrderValue:      true,
        pointsRedemptionThreshold: true,
        pointsRedemptionValue:     true,
      },
    });
    if (!settings) throw new AppError("Shop settings not found", 404);
    return {
      enableLoyaltyProgram:      settings.enableLoyaltyProgram,
      pointsPerRupee:            settings.pointsPerRupee,
      loyaltyMinOrderValue:      Number(settings.loyaltyMinOrderValue),
      pointsRedemptionThreshold: settings.pointsRedemptionThreshold,
      pointsRedemptionValue:     Number(settings.pointsRedemptionValue),
    };
  }

  async updateLoyaltyConfig(shopId: string, data: UpdateLoyaltyConfigDTO) {
    const existing = await AdminShopsRepository.findById(shopId);
    if (!existing) throw new AppError("Shop not found", 404);
    if (data.enableLoyaltyProgram === true) await QuotaService.assertFeatureEnabled(shopId, "loyaltyProgram");

    const settings = await prisma.shopSettings.upsert({
      where: { shopId },
      create: {
        id:     crypto.randomUUID(),
        shopId,
        ...(data.enableLoyaltyProgram      !== undefined && { enableLoyaltyProgram: data.enableLoyaltyProgram }),
        ...(data.pointsPerRupee            !== undefined && { pointsPerRupee: data.pointsPerRupee }),
        ...(data.loyaltyMinOrderValue      !== undefined && { loyaltyMinOrderValue: data.loyaltyMinOrderValue }),
        ...(data.pointsRedemptionThreshold !== undefined && { pointsRedemptionThreshold: data.pointsRedemptionThreshold }),
        ...(data.pointsRedemptionValue     !== undefined && { pointsRedemptionValue: data.pointsRedemptionValue }),
      },
      update: {
        ...(data.enableLoyaltyProgram      !== undefined && { enableLoyaltyProgram: data.enableLoyaltyProgram }),
        ...(data.pointsPerRupee            !== undefined && { pointsPerRupee: data.pointsPerRupee }),
        ...(data.loyaltyMinOrderValue      !== undefined && { loyaltyMinOrderValue: data.loyaltyMinOrderValue }),
        ...(data.pointsRedemptionThreshold !== undefined && { pointsRedemptionThreshold: data.pointsRedemptionThreshold }),
        ...(data.pointsRedemptionValue     !== undefined && { pointsRedemptionValue: data.pointsRedemptionValue }),
      },
      select: {
        enableLoyaltyProgram:      true,
        pointsPerRupee:            true,
        loyaltyMinOrderValue:      true,
        pointsRedemptionThreshold: true,
        pointsRedemptionValue:     true,
      },
    });

    return {
      enableLoyaltyProgram:      settings.enableLoyaltyProgram,
      pointsPerRupee:            settings.pointsPerRupee,
      loyaltyMinOrderValue:      Number(settings.loyaltyMinOrderValue),
      pointsRedemptionThreshold: settings.pointsRedemptionThreshold,
      pointsRedemptionValue:     Number(settings.pointsRedemptionValue),
    };
  }

  async bulkShopAction(data: BulkShopActionDTO) {
    const { shopIds, action } = data;
    let count = 0;

    switch (action) {
      case "activate":
        count = (await AdminShopsRepository.bulkUpdateStatus(shopIds, "active")).count;
        break;
      case "suspend":
        count = (await AdminShopsRepository.bulkUpdateStatus(shopIds, "suspended")).count;
        break;
      case "close":
        count = (await AdminShopsRepository.bulkUpdateStatus(shopIds, "closed")).count;
        break;
      case "reopen_orders":
        count = (await AdminShopsRepository.bulkUpdateOrderIntake(shopIds, true)).count;
        break;
      case "pause_orders":
        count = (await AdminShopsRepository.bulkUpdateOrderIntake(shopIds, false)).count;
        break;
    }

    return { affectedCount: count, action };
  }
}

export default new AdminShopsService();
