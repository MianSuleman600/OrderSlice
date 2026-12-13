import { prisma } from "../../config/prisma.js";

/**
 * Finance hub data access. Everything is aggregated in SQL (groupBy) and bounded
 * so we never pull whole shops x orders / shops x payouts result sets into memory.
 */
export const AdminFinanceRepository = {
  listShopOptions() {
    return prisma.shop.findMany({
      select: { id: true, profile: { select: { shopName: true } } },
      orderBy: [{ profile: { shopName: "asc" } }, { id: "asc" }],
    });
  },

  /**
   * Real gross online revenue per shop = sum of SUCCEEDED PaymentTransactions.
   * Optionally filtered by shop and by transaction createdAt window.
   */
  async sumSucceededTransactionsByShop(opts: { shopId?: string; dateFrom?: Date; dateTo?: Date }) {
    const where: Record<string, unknown> = { status: "succeeded" };
    if (opts.shopId) where.shopId = opts.shopId;
    if (opts.dateFrom || opts.dateTo) {
      const createdAt: Record<string, Date> = {};
      if (opts.dateFrom) createdAt.gte = opts.dateFrom;
      if (opts.dateTo) createdAt.lte = opts.dateTo;
      where.createdAt = createdAt;
    }
    return prisma.paymentTransaction.groupBy({
      by: ["shopId"],
      where,
      _sum: { amount: true },
      _count: { _all: true },
    });
  },

  /**
   * Real cash revenue per shop = sum of DELIVERED cash orders (preserves the
   * original intent of counting cash-on-delivery sales as gross volume).
   */
  async sumDeliveredCashOrdersByShop(opts: { shopId?: string; dateFrom?: Date; dateTo?: Date }) {
    const where: Record<string, unknown> = { status: "delivered", paymentType: "cash" };
    if (opts.shopId) where.shopId = opts.shopId;
    if (opts.dateFrom || opts.dateTo) {
      const createdAt: Record<string, Date> = {};
      if (opts.dateFrom) createdAt.gte = opts.dateFrom;
      if (opts.dateTo) createdAt.lte = opts.dateTo;
      where.createdAt = createdAt;
    }
    return prisma.order.groupBy({
      by: ["shopId"],
      where,
      _sum: { totalAmount: true },
      _count: { _all: true },
    });
  },

  /**
   * Real payout figures per shop+status from the PayoutRequest table.
   * completed => money actually paid out; pending/processing => awaiting release.
   */
  async sumPayoutsByShopAndStatus(opts: { shopId?: string }) {
    const where: Record<string, unknown> = {};
    if (opts.shopId) where.shopId = opts.shopId;
    return prisma.payoutRequest.groupBy({
      by: ["shopId", "status"],
      where,
      _sum: { amount: true },
    });
  },

  /** Latest processedAt per shop (most recent actual payout). */
  async latestProcessedPayoutByShop(opts: { shopId?: string }) {
    const where: Record<string, unknown> = { processedAt: { not: null } };
    if (opts.shopId) where.shopId = opts.shopId;
    return prisma.payoutRequest.groupBy({
      by: ["shopId"],
      where,
      _max: { processedAt: true },
    });
  },

  /** Resolve display names for a bounded set of shop ids. */
  async findShopNames(shopIds: string[]) {
    if (shopIds.length === 0) return [];
    return prisma.shop.findMany({
      where: { id: { in: shopIds } },
      select: { id: true, profile: { select: { shopName: true } } },
    });
  },
};
