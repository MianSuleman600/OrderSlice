// src/customer/shops/shops.repository.ts
//
// Data-access layer for customer-facing shop browsing.

import { Prisma } from "../../../generated/prisma/client.js";
import { prisma } from "../../config/prisma.js";
import { deliveryCandidates, shopsByDistance } from "./shops.distance.js";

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

  async searchDishes(input: {
    search: string; limit: number; offset: number;
    coordinates?: { lat: number; lng: number }; zoneIds?: string[];
  }) {
    const { search, limit, offset, coordinates, zoneIds } = input;
    const [result] = await prisma.$queryRaw<Array<{ total: number; ids: string[] }>>(Prisma.sql`
      WITH ${coordinates ? Prisma.sql`${deliveryCandidates(coordinates.lat, coordinates.lng)},` : Prisma.empty}
      matches AS (
        SELECT i.id, i."displayPriority",
          CASE
            WHEN lower(i.name) = lower(${search}) THEN 0
            WHEN strpos(lower(i.name), lower(${search})) > 0 THEN 1
            ELSE 2
          END AS relevance
        FROM "MenuItem" i
        JOIN "Category" c ON c.id = i."categoryId" AND c."shopId" = i."shopId"
        JOIN "Shop" s ON s.id = i."shopId"
        JOIN "ShopProfile" p ON p."shopId" = s.id
        ${coordinates ? Prisma.sql`JOIN candidates nearby ON nearby.id = s.id AND nearby.distance <= nearby."serviceRadiusKm"` : Prisma.empty}
        WHERE i."isActive" AND i."deletedAt" IS NULL AND c."isActive"
          AND s.status = 'active' AND s."deletedAt" IS NULL
          AND p.slug IS NOT NULL AND p.slug <> ''
          ${zoneIds ? Prisma.sql`AND p."zoneId" = ANY(${zoneIds}::text[])` : Prisma.empty}
          AND (
            strpos(lower(i.name), lower(${search})) > 0
            OR strpos(lower(i."nameUr"), lower(${search})) > 0
            OR strpos(lower(i.description), lower(${search})) > 0
            OR strpos(lower(c.name), lower(${search})) > 0
            OR strpos(lower(p."shopName"), lower(${search})) > 0
          )
      ), page AS (
        SELECT * FROM matches ORDER BY relevance, "displayPriority" DESC, id
        LIMIT ${limit} OFFSET ${offset}
      )
      SELECT (SELECT count(*)::int FROM matches) AS total,
        COALESCE(array_agg(id ORDER BY relevance, "displayPriority" DESC, id), ARRAY[]::text[]) AS ids
      FROM page`);
    const ids = result?.ids ?? [];
    const rows = ids.length ? await prisma.menuItem.findMany({
      where: {
        id: { in: ids }, isActive: true, deletedAt: null,
        category: { isActive: true },
        shop: { status: "active", deletedAt: null },
      },
      select: {
        id: true, name: true, description: true, imageUrl: true, imageAsset: true,
        sellingPrice: true, hasVariants: true, shopId: true,
        category: { select: { name: true } },
        shop: { select: { profile: { select: { shopName: true, slug: true } } } },
        modifierGroups: {
          where: { isActive: true },
          select: { isRequired: true, minSelect: true },
        },
      },
    }) : [];
    const byId = new Map(rows.map(row => [row.id, row]));
    return {
      items: ids.flatMap(id => {
        const row = byId.get(id);
        return row ? [row] : [];
      }),
      total: result?.total ?? 0,
    };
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
              select: {
                variantId: true,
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
