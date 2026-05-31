// src/features/transactions/transactions.repository.ts
//
// Data-access layer for owner transaction hub.

import { prisma } from "../../config/prisma.js";

export const TransactionsRepository = {
  async findOrdersWithCustomer(shopId: string) {
    return prisma.order.findMany({
      where:   { shopId },
      include: {
        customer: { include: { profile: true } },
      },
      orderBy: { createdAt: "desc" },
    });
  },
};
