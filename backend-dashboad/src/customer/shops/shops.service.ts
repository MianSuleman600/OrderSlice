// src/customer/shops/shops.service.ts
// Public, read-only service for customer-facing shop browsing.
//
// Business logic layer — delegates DB access to the repository.

import { CustomerShopsRepository } from "./shops.repository.js";
import { describeImage, withBranding, withImage } from "../../features/Upload/media.view.js";
import { AppError } from "../../utils/AppError.js";

class CustomerShopService {
  /**
   * List all active shops with their public profiles.
   * No auth required — this is the customer discovery feed.
   */
  async listShops(query: {
    search?: string;
    cuisineType?: string;
    limit?: number;
    offset?: number;
  }) {
    const { search, cuisineType } = query;
    const limit  = query.limit  ?? 20;
    const offset = query.offset ?? 0;

    // Build profile filter separately to satisfy exactOptionalPropertyTypes
    const profileFilter: Record<string, unknown> = { isNot: null };
    if (search) {
      profileFilter.OR = [
        { shopName: { contains: search, mode: "insensitive" } },
        { description: { contains: search, mode: "insensitive" } },
        { city: { contains: search, mode: "insensitive" } },
      ];
    }
    if (cuisineType) {
      profileFilter.cuisineType = { contains: cuisineType, mode: "insensitive" };
    }

    const [shops, total] = await CustomerShopsRepository.findActiveShops(profileFilter, {
      skip: offset,
      take: limit,
    });

    return { shops: shops.map(shop => ({ ...shop, profile: shop.profile ? withBranding(shop.profile) : null })), pagination: { limit, offset, total } };
  }

  /**
   * Get a single shop by slug — public page.
   */
  async getShopBySlug(slug: string) {
    const profile = await CustomerShopsRepository.findShopBySlug(slug);

    if (!profile || !profile.shop || profile.shop.deletedAt !== null || profile.shop.status !== "active") {
      throw new AppError("Shop not found", 404);
    }

    return {
      id: profile.shop.id,
      shopName: profile.shopName,
      slug: profile.slug,
      logoUrl: profile.logoUrl,
      bannerUrl: profile.bannerUrl,
      logo: describeImage(profile.logoUrl, profile.logoAsset),
      banner: describeImage(profile.bannerUrl, profile.bannerAsset),
      supportPhone: profile.supportPhone,
      supportEmail: profile.supportEmail,
      city: profile.city,
      addressLine1: profile.addressLine1,
      description: profile.description,
      cuisineType: profile.cuisineType,
      avgRating: profile.avgRating,
      totalReviews: profile.totalReviews,
      isAcceptingOrders: profile.shop.isAcceptingOrders,
      settings: profile.shop.settings,
    };
  }

  /**
   * Get menu for a shop — categories + active items + available variants.
   */
  async getShopMenu(shopId: string) {
    const shop = await CustomerShopsRepository.findShopStatus(shopId);

    if (!shop || shop.status !== "active") {
      throw new AppError("Shop not found", 404);
    }

    const [categories, deals] = await Promise.all([
      CustomerShopsRepository.findShopMenu(shopId),
      CustomerShopsRepository.findShopDeals(shopId),
    ]);

    return {
      categories: categories.map(category => withImage({ ...category, menuItems: category.menuItems.map(withImage) })),
      deals: deals.map(deal => withImage({
        ...deal, items: deal.items.map(item => ({ ...item, menuItem: withImage(item.menuItem) })),
      })),
    };
  }

  /**
   * Get active banners for a shop — public promotions carousel.
   */
  async getShopBanners(shopId: string) {
    const shop = await CustomerShopsRepository.findShopStatus(shopId);

    if (!shop || shop.status !== "active") {
      throw new AppError("Shop not found", 404);
    }

    return (await CustomerShopsRepository.findShopBanners(shopId, new Date())).map(withImage);
  }
}

export default new CustomerShopService();
