import { canAcceptHybridOrders } from "../../features/billing/billing.service.js";
// src/customer/shops/shops.service.ts
// Public, read-only service for customer-facing shop browsing.
//
// Business logic layer — delegates DB access to the repository.

import { CustomerShopsRepository } from "./shops.repository.js";
import { describeImage, withBranding, withImage } from "../../features/Upload/media.view.js";
import { AppError } from "../../utils/AppError.js";
import { isShopOpenNow } from "../../utils/time.utils.js";
import { listActiveZones } from "../zones/zones.service.js";
import { zoneDescendants } from "../zones/deliveryZones.js";

type PublicIngredientEntry = {
  name: string;
  nameUr?: string | null;
  category: string;
  slug?: string | null;
  imageUrl?: string | null;
  isVeg?: boolean | null;
};

function extractPublicIngredients(
  recipe?: {
    ingredients: Array<{
      inventoryItem: {
        name: string;
        category: string;
        ingredient?: {
          slug: string;
          nameEn: string;
          nameUr: string;
          imageUrl: string;
          isVeg: boolean | null;
        } | null;
      };
    }>;
  },
): PublicIngredientEntry[] {
  const seen = new Set<string>();
  const result: PublicIngredientEntry[] = [];

  for (const row of recipe?.ingredients ?? []) {
    const linked = row.inventoryItem?.ingredient;
    const name = (linked?.nameEn ?? row.inventoryItem?.name)?.trim();
    if (!name) continue;
    const key = (linked?.slug ?? name).toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push({
      name,
      nameUr: linked?.nameUr ?? null,
      category: String(row.inventoryItem.category),
      slug: linked?.slug ?? null,
      imageUrl: linked?.imageUrl ?? null,
      isVeg: linked?.isVeg ?? null,
    });
  }

  return result;
}

class CustomerShopService {
  /**
   * List all active shops with their public profiles.
   * No auth required — this is the customer discovery feed.
   */
  async listShops(query: {
    search?: string | undefined;
    cuisineType?: string | undefined;
    limit?: number | undefined;
    offset?: number | undefined;
    lat?: number | undefined;
    lng?: number | undefined;
    zoneId?: string | undefined;
  }) {
    const { search, cuisineType, lat, lng, zoneId } = query;
    const limit  = query.limit  ?? 20;
    const offset = query.offset ?? 0;

    // Build profile filter separately to satisfy exactOptionalPropertyTypes
    const profileFilter: Record<string, unknown> = {};
    if (search) {
      profileFilter.OR = [
        { shopName: { contains: search, mode: "insensitive" } },
        { description: { contains: search, mode: "insensitive" } },
        { city: { contains: search, mode: "insensitive" } },
        { cuisineType: { contains: search, mode: "insensitive" } },
      ];
    }
    if (cuisineType) {
      profileFilter.cuisineType = { contains: cuisineType, mode: "insensitive" };
    }

    const ranked = lat !== undefined && lng !== undefined
      ? await CustomerShopsRepository.findDistancePage({ lat, lng, search, cuisineType, limit, offset })
      : null;
    if (zoneId && !ranked) profileFilter.zoneId = { in: zoneDescendants(await listActiveZones(), zoneId) };

    const [shops, total] = await CustomerShopsRepository.findActiveShops(
      Object.keys(profileFilter).length ? { is: profileFilter } : { isNot: null }, {
      skip: ranked ? 0 : offset,
      take: limit,
      ...(ranked && { ids: ranked.page.map(shop => shop.id) }),
    });

    const present = (shop: (typeof shops)[number], rank?: NonNullable<typeof ranked>["page"][number]) => ({
      ...shop,
      profile: shop.profile ? withBranding(shop.profile) : null,
      distanceKm: rank?.distanceKm ?? null,
      isOpenNow: rank?.isOpenNow ?? (shop.isAcceptingOrders && isShopOpenNow(shop.settings?.openingMinutes, shop.settings?.closingMinutes, shop.settings?.timezone)),
      deliveryFee: shop.settings?.deliveryFee ?? null,
      estimatedDeliveryMinutes: shop.settings
        ? shop.settings.avgPrepTimeMins + (rank ? Math.min(45, Math.max(4, Math.round(rank.distanceKm * 2.5))) : 0)
        : null,
    });
    const byId = new Map(shops.map(shop => [shop.id, shop]));
    const results = ranked ? ranked.page.flatMap(rank => {
      const shop = byId.get(rank.id);
      return shop ? [present(shop, rank)] : [];
    }) : shops.map(shop => present(shop));
    return { shops: results, pagination: { limit, offset, total: ranked?.total ?? total } };
  }

  async searchDishes(query: {
    search: string; limit: number; offset: number;
    lat?: number | undefined; lng?: number | undefined; zoneId?: string | undefined;
  }) {
    const { search, limit, offset, lat, lng, zoneId } = query;
    const coordinates = lat !== undefined && lng !== undefined ? { lat, lng } : undefined;
    const { items, total } = await CustomerShopsRepository.searchDishes({
      search, limit, offset,
      ...(coordinates ? { coordinates } : zoneId ? {
        zoneIds: zoneDescendants(await listActiveZones(), zoneId),
      } : {}),
    });
    const dishes = items.flatMap(({ category, shop, shopId, ...item }) => shop.profile?.slug ? [{
      item: withImage(item),
      categoryName: category.name,
      shopId,
      shopName: shop.profile.shopName,
      shopSlug: shop.profile.slug,
    }] : []);
    return { dishes, pagination: { total, limit, offset } };
  }

  /**
   * Get a single shop by slug — public page.
   */
  async getShopBySlug(slug: string) {
    const profile = await CustomerShopsRepository.findShopBySlug(slug);

    if (!profile || !profile.shop || profile.shop.deletedAt !== null || profile.shop.status !== "active") {
      throw new AppError("Shop not found", 404);
    }

    const isAcceptingOrders = profile.shop.isAcceptingOrders && await canAcceptHybridOrders(profile.shop.id);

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
      isAcceptingOrders,
      isOpenNow:
        isAcceptingOrders &&
        (Boolean(profile.shop.settings?.allowPreOrders) ||
          isShopOpenNow(
            profile.shop.settings?.openingMinutes,
            profile.shop.settings?.closingMinutes,
            profile.shop.settings?.timezone,
          )),
      settings: profile.shop.settings,
    };
  }

  /**
   * Get menu for a shop — categories + active items + available variants.
   */
  async getShopMenu(shopId: string, listing = false) {
    const shop = await CustomerShopsRepository.findShopStatus(shopId);

    if (!shop || shop.status !== "active") {
      throw new AppError("Shop not found", 404);
    }

    const [menu, deals] = await Promise.all([
      CustomerShopsRepository.findShopMenu(shopId, listing),
      CustomerShopsRepository.findShopDeals(shopId),
    ]);

    return {
      categories: menu.listing
        ? menu.categories.map(category => withImage({
          ...category,
          menuItems: category.menuItems.map(item => withImage(item)),
        }))
        : menu.categories.map(category => withImage({
          ...category,
          menuItems: category.menuItems.map(({ recipes, ...item }) => ({
            ...withImage(item),
            ...(recipes && {
              ingredients: extractPublicIngredients(recipes.find(recipe => !recipe.variantId)),
              variantIngredients: Object.fromEntries(item.variants.flatMap(variant => {
                const recipe = recipes.find(entry => entry.variantId === variant.id);
                return recipe ? [[variant.id, extractPublicIngredients(recipe)]] : [];
              })),
            }),
          })),
        })),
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
