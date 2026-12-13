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
        orderBy: [params.orderBy, { id: "asc" }],
      }),
      prisma.order.count({ where: params.where }),
    ]);
    return { orders, total };
  },

  async countByStatus(where: Prisma.OrderWhereInput, filters: Record<string, Prisma.OrderWhereInput>) {
    const counts = await Promise.all(Object.entries(filters).map(async ([status, filter]) => [
      status, await prisma.order.count({ where: { AND: [where, filter] } }),
    ] as const));
    return Object.fromEntries(counts);
  },

  async sumCompleted(where: Prisma.OrderWhereInput) {
    const result = await prisma.order.aggregate({
      where: { AND: [where, { status: "delivered" }] },
      _sum: { totalAmount: true },
    });
    return result._sum.totalAmount;
  },
};
