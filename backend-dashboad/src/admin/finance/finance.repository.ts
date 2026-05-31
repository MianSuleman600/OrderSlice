import { prisma } from "../../config/prisma.js";

export const AdminFinanceRepository = {
  async findShopsWithDeliveredOrders(orderWhere?: Record<string, unknown>) {
    return prisma.shop.findMany({
      include: {
        profile: { select: { shopName: true } },
        orders: {
          where: orderWhere ?? { status: "delivered" },
          select: {
            totalAmount: true,
            createdAt: true,
            items: { select: { quantity: true, baseUnitPrice: true, unitCommissionAmount: true } },
          },
        },
      },
    });
  },
};