// src/customer/shops/shops.repository.ts
//
// Data-access layer for customer-facing shop browsing.

import type { Prisma } from "../../../generated/prisma/client.js";
import { prisma } from "../../config/prisma.js";
import { shopsByDistance } from "./shops.distance.js";

export const CustomerShopsRepository = {
  async findActiveShops(
    profileFilter: Record<string, unknown>,
    { skip, take, ids }: { skip: number; take: number; ids?: string[] },
  ) {
    const where = {
      status: "active",
      deletedAt: null,
      profile: profileFilter,
      ...(ids && { id: { in: ids } }),
    } as Prisma.ShopWhereInput;

    // These independent reads don't need a transaction (or its extra pooler
    // round trips). Pagination totals can change as shops are updated anyway.
    return Promise.all([
      prisma.shop.findMany({
        where,
        select: {
          id: true,
          isAcceptingOrders: true,
          profile: {
            select: {
              shopName: true,
              slug: true,
              logoUrl: true,
              bannerUrl: true,
              logoAsset: true,
              bannerAsset: true,
              city: true,
              zoneId: true,
              description: true,
              cuisineType: true,
              avgRating: true,
              totalReviews: true,
            },
          },
          settings: {
            select: {
              latitude: true,
              timezone: true,
              longitude: true,
              openingMinutes: true,
              closingMinutes: true,
              avgPrepTimeMins: true,
              minOrderAmount: true,
              deliveryFee: true,
              freeDeliveryMin: true,
              serviceRadiusKm: true,
            },
          },
        },
        orderBy: [
          { profile: { avgRating: "desc" } },
          { createdAt: "desc" },
          { id: "asc" },
        ],
        skip,
        take,
      }),
      prisma.shop.count({ where }),
    ]);
  },

  async findDistancePage(input: Parameters<typeof shopsByDistance>[0]) {
    const [result] = await prisma.$queryRaw<Array<{
      total: number;
      page: Array<{ id: string; distanceKm: number; isOpenNow: boolean }>;
    }>>(shopsByDistance(input));
    return result ?? { total: 0, page: [] };
  },

  async findShopBySlug(slug: string) {
    return prisma.shopProfile.findUnique({
      where: { slug },
      include: {
        logoAsset: true,
        bannerAsset: true,
        shop: {
          select: {
            id: true,
            status: true,
            deletedAt: true,
            isAcceptingOrders: true,
            settings: {
              select: {
                timezone: true,
                latitude: true,
                longitude: true,
                openingMinutes: true,
                closingMinutes: true,
                avgPrepTimeMins: true,
                minOrderAmount: true,
                deliveryFee: true,
                freeDeliveryMin: true,
                serviceRadiusKm: true,
                autoAcceptOrders: true,
                allowPreOrders: true,
                showInstructionChips: true,
              },
            },
          },
        },
      },
    });
  },

  async findShopStatus(shopId: string) {
    return prisma.shop.findUnique({
      where:  { id: shopId, deletedAt: null },
      select: { status: true },
    });
  },

  async findShopMenu(shopId: string, listing = false) {
    const query = {
      where:   { shopId, isActive: true },
      orderBy: { sortOrder: "asc" },
      select: {
        id: true,
        name: true,
        description: true,
        imageUrl: true,
        imageAsset: true,
        sortOrder: true,
        menuItems: {
          where:   { isActive: true, deletedAt: null },
          orderBy: [{ displayPriority: "desc" }, { createdAt: "desc" }],
          select: {
            id: true,
            name: true,
            nameUr: true,
            spiceLevel: true,
            description: true,
            imageUrl: true,
            imageAsset: true,
            displayPrepTime: true,
            displayPriority: true,
            itemBadge: true,
            hasVariants: true,
            sellingPrice: true,
            originalPrice: true,
            variants: {
              where:   { isAvailable: true },
              orderBy: { sellingPrice: "asc" },
              select: {
                id: true,
                sizeName: true,
                servesPeople: true,
                slices: true,
                sellingPrice: true,
                originalPrice: true,
              },
            },
            modifierGroups: {
              where:   { isActive: true },
              orderBy: { sortOrder: "asc" },
              select: {
                id:          true,
                name:        true,
                description: true,
                isRequired:  true,
                minSelect:   true,
                maxSelect:   true,
                sortOrder:   true,
                options: {
                  where:   { isAvailable: true },
                  orderBy: { sortOrder: "asc" },
                  select: {
                    id:              true,
                    name:            true,
                    priceAdjustment: true,
                    isDefault:       true,
                    sortOrder:       true,
                    ingredient: {
                      select: {
                        id:       true,
                        slug:     true,
                        nameEn:   true,
                        nameUr:   true,
                        imageUrl: true,
                        isVeg:    true,
                      },
                    },
                  },
                },
              },
            },
            recipes: {
              where:   { isActive: true },
              orderBy: { createdAt: "asc" },
              take:    2,
              select: {
                ingredients: {
                  orderBy: { sortOrder: "asc" },
                  select: {
                    inventoryItem: {
                      select: {
                        name:     true,
                        category: true,
                        ingredient: {
                          select: {
                            id:       true,
                            slug:     true,
                            nameEn:   true,
                            nameUr:   true,
                            imageUrl: true,
                            isVeg:    true,
                          },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    } satisfies Prisma.CategoryFindManyArgs;

    if (!listing) return { listing: false as const, categories: await prisma.category.findMany(query) };

    const { select } = query;
    const items = select.menuItems;
    const groups = items.select.modifierGroups;
    const categories = await prisma.category.findMany({
      ...query,
      select: {
        ...select,
        menuItems: {
          ...items,
          select: {
            ...items.select,
            recipes: false,
            modifierGroups: { ...groups, select: { ...groups.select, options: false } },
          },
        },
      },
    });
    return { listing: true as const, categories };
  },

  async findShopDeals(shopId: string) {
    return prisma.deal.findMany({
      where:  { shopId, isActive: true },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        title: true,
        description: true,
        imageUrl: true,
        imageAsset: true,
        dealPrice: true,
        items: {
          select: {
            id: true,
            locked: true,
            quantity: true,
            menuItem: {
              select: { id: true, name: true, sellingPrice: true, imageUrl: true, imageAsset: true },
            },
            variant: {
              select: { id: true, sizeName: true, sellingPrice: true },
            },
          },
        },
      },
    });
  },

  async findShopBanners(shopId: string, now: Date) {
    return prisma.banner.findMany({
      where: {
        shopId,
        isActive: true,
        OR: [
          { startDate: null, endDate: null },
          { startDate: { lte: now }, endDate: null },
          { startDate: null, endDate: { gte: now } },
          { startDate: { lte: now }, endDate: { gte: now } },
        ],
      },
      orderBy: [{ priority: "desc" }, { createdAt: "desc" }],
      select: {
        id: true,
        title: true,
        subtitle: true,
        imageUrl: true,
        imageAsset: true,
        linkType: true,
        linkId: true,
        externalUrl: true,
        hasCountdown: true,
        countdownEnd: true,
        priority: true,
      },
    });
  },
};
