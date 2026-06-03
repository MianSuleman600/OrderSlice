// src/features/transactions/transactions.repository.ts
//
// Data-access layer for the owner transaction hub. Sources REAL records:
//   - PaymentTransaction  → online (gateway) payments
//   - Order (cash)        → cash payments (no gateway ledger exists for these)
//   - PayoutRequest       → settlements/withdrawals

import { prisma } from "../../config/prisma.js";

export const TransactionsRepository = {
  /** Real gateway payment transactions for the shop (online payments). */
  async findPaymentTransactions(shopId: string, limit = 500) {
    return prisma.paymentTransaction.findMany({
      where: { shopId },
      include: {
        order: { select: { id: true, platformFee: true } },
        customer: { include: { profile: true } },
      },
      orderBy: { createdAt: "desc" },
      take: limit,
    });
  },

  /** Cash orders only — these have no PaymentTransaction record. */
  async findCashOrders(shopId: string, limit = 500) {
    return prisma.order.findMany({
      where: {
        shopId,
        OR: [{ paymentType: "cash" }, { paymentType: null }],
      },
      include: { customer: { include: { profile: true } } },
      orderBy: { createdAt: "desc" },
      take: limit,
    });
  },

  /** Real payout requests for the shop. */
  async findPayouts(shopId: string, limit = 200) {
    return prisma.payoutRequest.findMany({
      where: { shopId },
      orderBy: { createdAt: "desc" },
      take: limit,
    });
  },
};
