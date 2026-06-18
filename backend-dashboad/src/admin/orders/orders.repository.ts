import { prisma } from "../../config/prisma.js";
import type { Prisma } from "../../../generated/prisma/client.js";

export const AdminOrdersRepository = {
  async findManyPaginated(params: {
    skip: number;
    take: number;
    where: Prisma.OrderWhereInput;
    orderBy: Prisma.OrderOrderByWithRelationInput;
  }) {
    const [orders, total] = await Promise.all([
      prisma.order.findMany({
        skip: params.skip,
        take: params.take,
        where: params.where,
        include: {
          shop:     { include: { profile: { select: { shopName: true, city: true } } } },
          customer: { include: { profile: true } },
          address:  { select: { city: true } },
          items:    { select: { quantity: true, name: true, unitPrice: true } },
        },
        orderBy: params.orderBy,
      }),
      prisma.order.count({ where: params.where }),
    ]);
    return { orders, total };
  },

  async countByStatus() {
    const counts = await prisma.order.groupBy({
      by: ["status"],
      where: { deletedAt: null },
      _count: true,
    });
    return Object.fromEntries(counts.map((c) => [c.status, c._count]));
  },
};