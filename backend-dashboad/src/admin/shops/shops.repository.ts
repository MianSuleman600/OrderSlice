import { prisma } from "../../config/prisma.js";
import type { ShopStatus } from "../../../generated/prisma/client.js";
import { releaseClosedShopMedia, restoreShopMedia } from "../../features/Upload/media.lifecycle.js";
import type { Prisma } from "../../../generated/prisma/client.js";

const shopWithOwnerInclude = {
  profile: { select: { shopName: true } },
  owner:   { include: { user: { select: { email: true } } } },
} as const;

export const AdminShopsRepository = {
  async findAll() {
    return prisma.shop.findMany({
      include: shopWithOwnerInclude,
      orderBy: { createdAt: "desc" },
    });
  },

  async findManyPaginated(params: {
    skip: number;
    take: number;
    where: Prisma.ShopWhereInput;
    orderBy: Prisma.ShopOrderByWithRelationInput;
  }) {
    const [shops, total] = await Promise.all([
      prisma.shop.findMany({
        skip: params.skip,
        take: params.take,
        where: params.where,
        include: shopWithOwnerInclude,
        orderBy: params.orderBy,
      }),
      prisma.shop.count({ where: params.where }),
    ]);
    return { shops, total };
  },

  async findById(shopId: string) {
    return prisma.shop.findUnique({
      where:  { id: shopId },
      select: { id: true },
    });
  },

  async findByIdFull(shopId: string) {
    return prisma.shop.findUnique({
      where: { id: shopId },
      include: {
        ...shopWithOwnerInclude,
        profile: true,
        settings: true,
        subscription: true,
        PlanHistory: { orderBy: { createdAt: "desc" }, take: 20 },
        _count: { select: { orders: true, menuItems: true, banners: true, inventoryItems: true } },
      },
    });
  },

  async updateStatus(shopId: string, status: ShopStatus) {
    return prisma.$transaction(async tx => {
      const shop = await tx.shop.update({ where: { id: shopId }, data: { status }, include: shopWithOwnerInclude });
      if (status === "closed") await releaseClosedShopMedia(tx, [shopId]);
      else if (status === "active") await restoreShopMedia(tx, [shopId]);
      return shop;
    });
  },

  async updateOrderIntake(shopId: string, isAcceptingOrders: boolean) {
    return prisma.shop.update({
      where: { id: shopId },
      data: {
        isAcceptingOrders,
        ordersPausedAt: isAcceptingOrders ? null : new Date(),
      },
      include: shopWithOwnerInclude,
    });
  },

  async bulkUpdateStatus(shopIds: string[], status: ShopStatus) {
    return prisma.$transaction(async tx => {
      const shops = await tx.shop.updateManyAndReturn({ where: { id: { in: shopIds } }, data: { status }, select: { id: true } });
      const affectedIds = shops.map(shop => shop.id);
      if (status === "closed") await releaseClosedShopMedia(tx, affectedIds);
      else if (status === "active") await restoreShopMedia(tx, affectedIds);
      return { count: affectedIds.length };
    });
  },

  async bulkUpdateOrderIntake(shopIds: string[], isAcceptingOrders: boolean) {
    return prisma.shop.updateMany({
      where: { id: { in: shopIds } },
      data: {
        isAcceptingOrders,
        ordersPausedAt: isAcceptingOrders ? null : new Date(),
      },
    });
  },
};