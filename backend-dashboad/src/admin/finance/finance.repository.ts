import { prisma } from "../../config/prisma.js";

export const AdminFinanceRepository = {
  async findShopsWithDeliveredOrders(orderWhere?: Record<string, unknown>, shopWhere?: Record<string, unknown>) {
    return prisma.shop.findMany({
      where: shopWhere,
      include: {
        profile: { select: { shopName: true } },
        orders: {
          where: orderWhere ?? { status: "delivered" },
          select: {
            totalAmount: true,
            createdAt: true,
          },
        },
      },
    });
  },
};
