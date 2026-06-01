import { prisma } from "../../config/prisma.js";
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

  async updateStatus(shopId: string, status: string) {
    return prisma.shop.update({
      where:   { id: shopId },
      data:    { status: status as any },
      include: shopWithOwnerInclude,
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

  async bulkUpdateStatus(shopIds: string[], status: string) {
    return prisma.shop.updateMany({
      where: { id: { in: shopIds } },
      data:  { status: status as any },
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