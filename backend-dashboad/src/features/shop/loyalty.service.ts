// src/features/shop/loyalty.service.ts
//
// Loyalty program business logic.
// Points are earned when an order reaches "delivered" status.
// Transactional — runs inside the order status update $transaction.

import type { Prisma } from "../../../generated/prisma/client.js";
import { prisma } from "../../config/prisma.js";
import { logger } from "../../lib/logger.js";
import { AppError, NotFoundError } from "../../utils/AppError.js";

const log = logger.child({ module: "loyalty" });

// ── Types ────────────────────────────────────────────────────────────────────

interface AwardPointsInput {
  shopId:     string;
  customerId: string;
  orderId:    string;
  orderTotal: number;
}

interface RedeemPointsInput {
  shopId:     string;
  customerId: string;
  points:     number;
  orderId?:   string | undefined;
}

interface LoyaltyStats {
  totalAccounts:          number;
  totalPointsIssued:      number;
  totalPointsRedeemed:    number;
  totalPointsOutstanding: number;
  recentTransactions:     unknown[];
}

interface Reward {
  id:             string;
  name:           string;
  description:    string;
  pointsRequired: number;
  icon:           string;
}

interface LoyaltyCustomer {
  id:            string;
  customerId:    string;
  customerName:  string | null;
  customerEmail: string | null;
  pointsBalance: number;
  totalEarned:   number;
  totalRedeemed: number;
  createdAt:     Date;
}

// ── Service ──────────────────────────────────────────────────────────────────

export const LoyaltyService = {
  /**
   * Award loyalty points for a delivered order.
   *
   * Called INSIDE the order status update transaction.
   * - Loads the shop's loyalty configuration
   * - Checks eligibility (program enabled, order meets minimum)
   * - Calculates points: floor(orderTotal × pointsPerRupee)
   * - Upserts the customer's loyalty account (increment balance + totalEarned)
   * - Creates an immutable transaction ledger entry
   *
   * @param tx  The Prisma transaction client from the caller
   */
  async awardPointsForOrder(
    tx:   Prisma.TransactionClient,
    data: AwardPointsInput,
  ): Promise<{ awarded: boolean; points: number }> {
    // Load loyalty settings
    const settings = await tx.shopSettings.findUnique({
      where: { shopId: data.shopId },
      select: {
        enableLoyaltyProgram:   true,
        pointsPerRupee:         true,
        loyaltyMinOrderValue:   true,
      },
    });

    if (!settings?.enableLoyaltyProgram) {
      return { awarded: false, points: 0 };
    }

    // Check minimum order value
    if (data.orderTotal < Number(settings.loyaltyMinOrderValue ?? 0)) {
      log.info(
        { orderId: data.orderId, total: data.orderTotal, min: settings.loyaltyMinOrderValue },
        "Order below loyalty minimum — no points awarded",
      );
      return { awarded: false, points: 0 };
    }

    // Calculate points
    const pointsPerRupee = settings.pointsPerRupee ?? 0.04;
    const points = Math.floor(data.orderTotal * pointsPerRupee);

    if (points <= 0) {
      return { awarded: false, points: 0 };
    }

    // Prevent duplicate awards for the same order
    const existing = await tx.loyaltyTransaction.findFirst({
      where: {
        orderId: data.orderId,
        type:    "earn",
      },
      select: { id: true },
    });

    if (existing) {
      log.warn(
        { orderId: data.orderId },
        "Loyalty points already awarded for this order — skipping duplicate",
      );
      return { awarded: false, points: 0 };
    }

    // Upsert the loyalty account (create if first order, increment if existing)
    const account = await tx.customerLoyaltyAccount.upsert({
      where: {
        customerId_shopId: {
          customerId: data.customerId,
          shopId:     data.shopId,
        },
      },
      create: {
        id:            crypto.randomUUID(),
        customerId:    data.customerId,
        shopId:        data.shopId,
        pointsBalance: points,
        totalEarned:   points,
        updatedAt:     new Date(),
      },
      update: {
        pointsBalance: { increment: points },
        totalEarned:   { increment: points },
      },
    });

    // Create immutable transaction record
    await tx.loyaltyTransaction.create({
      data: {
        id:        crypto.randomUUID(),
        accountId: account.id,
        type:      "earn",
        points,
        orderId:   data.orderId,
        note:      `Earned ${points} points for order #${data.orderId.slice(-6).toUpperCase()}`,
      },
    });

    log.info(
      { shopId: data.shopId, customerId: data.customerId, orderId: data.orderId, points },
      "Loyalty points awarded",
    );

    return { awarded: true, points };
  },

  /**
   * Get aggregated loyalty statistics for a shop (admin dashboard).
   */
  async getShopLoyaltyStats(shopId: string): Promise<LoyaltyStats> {
    const [accounts, recentTransactions] = await Promise.all([
      prisma.customerLoyaltyAccount.aggregate({
        where: { shopId },
        _count: true,
        _sum: {
          totalEarned:   true,
          totalRedeemed: true,
          pointsBalance: true,
        },
      }),
      prisma.loyaltyTransaction.findMany({
        where: { CustomerLoyaltyAccount: { shopId } },
        orderBy: { createdAt: "desc" },
        take: 20,
        include: {
          CustomerLoyaltyAccount: {
            select: {
              Customer: {
                select: {
                  profile: {
                    select: {
                      user: { select: { email: true } },
                    },
                  },
                },
              },
            },
          },
        },
      }),
    ]);

    return {
      totalAccounts:          accounts._count,
      totalPointsIssued:      accounts._sum.totalEarned   ?? 0,
      totalPointsRedeemed:    accounts._sum.totalRedeemed  ?? 0,
      totalPointsOutstanding: accounts._sum.pointsBalance  ?? 0,
      recentTransactions,
    };
  },

  /**
   * Redeem loyalty points for a customer.
   * Runs inside a Prisma $transaction.
   */
  async redeemPoints(
    data: RedeemPointsInput,
  ): Promise<{ redeemed: boolean; points: number; balanceAfter: number }> {
    const { shopId, customerId, points, orderId } = data;

    // Load shop loyalty settings
    const settings = await prisma.shopSettings.findUnique({
      where: { shopId },
      select: {
        enableLoyaltyProgram:      true,
        pointsRedemptionThreshold: true,
        pointsRedemptionValue:     true,
      },
    });

    if (!settings?.enableLoyaltyProgram) {
      throw new AppError("Loyalty program is not enabled for this shop", 400);
    }

    // Check points meet redemption threshold
    const threshold = settings.pointsRedemptionThreshold ?? 500;
    if (points < threshold) {
      throw new AppError(
        `Minimum ${threshold} points required for redemption`,
        400,
      );
    }

    // Load the customer's loyalty account
    const account = await prisma.customerLoyaltyAccount.findUnique({
      where: { customerId_shopId: { customerId, shopId } },
    });

    if (!account) {
      throw new NotFoundError("Loyalty account not found");
    }

    if (account.pointsBalance < points) {
      throw new AppError("Insufficient loyalty points balance", 400);
    }

    // Prevent duplicate redemption for the same order
    if (orderId) {
      const existing = await prisma.loyaltyTransaction.findFirst({
        where: { orderId, type: "redeem" },
        select: { id: true },
      });
      if (existing) {
        throw new AppError("Points already redeemed for this order", 409);
      }
    }

    // Each point is worth (value / threshold) rupees; the threshold is just the
    // MINIMUM redemption. The discount is PROPORTIONAL to the points redeemed,
    // so redeeming more gives more discount and we never over-deduct points for
    // a flat discount (the previous code deducted N points but always applied
    // the same fixed value, so redeeming above the threshold lost points).
    const redemptionValue = Number(settings.pointsRedemptionValue ?? 150);
    const pointValue = threshold > 0 ? redemptionValue / threshold : 0;
    const discountValue = Math.round(points * pointValue * 100) / 100;

    // Run the update + transaction ledger entry in a transaction
    const result = await prisma.$transaction(async (tx) => {
      // Atomic, guarded decrement — only succeeds if the balance still covers
      // the points. Prevents concurrent double-spend / negative balance (the
      // earlier read-then-write check had a race window).
      const dec = await tx.customerLoyaltyAccount.updateMany({
        where: { id: account.id, pointsBalance: { gte: points } },
        data: {
          pointsBalance: { decrement: points },
          totalRedeemed: { increment: points },
        },
      });
      if (dec.count === 0) {
        throw new AppError("Insufficient loyalty points balance", 400);
      }

      await tx.loyaltyTransaction.create({
        data: {
          id:        crypto.randomUUID(),
          accountId: account.id,
          type:      "redeem",
          points,
          orderId: orderId ?? null,
          note: `Redeemed ${points} points for PKR ${discountValue} discount`,
        },
      });

      // Apply the monetary discount to the order total
      if (orderId) {
        const order = await tx.order.findUnique({
          where: { id: orderId },
          select: { totalAmount: true },
        });
        if (order) {
          const discounted = Math.max(0, Number(order.totalAmount) - discountValue);
          await tx.order.update({
            where: { id: orderId },
            data:  { totalAmount: discounted },
          });
        }
      }

      const updated = await tx.customerLoyaltyAccount.findUnique({ where: { id: account.id } });
      return updated!;
    });

    log.info(
      { shopId, customerId, points, discountValue, balanceAfter: result.pointsBalance },
      "Loyalty points redeemed — discount applied",
    );

    return { redeemed: true, points, balanceAfter: result.pointsBalance };
  },

  /**
   * Validate a checkout redemption and compute the capped points + rupee
   * discount. Returns null when the shop has no loyalty program, the customer
   * has no account, or they can't meet the minimum. The points used are capped
   * to (a) what the customer holds and (b) what the order total can absorb — so
   * the discount never exceeds the order and points are never wasted.
   */
  async previewRedemption(
    shopId:           string,
    customerId:       string,
    requestedPoints:  number,
    preDiscountTotal: number,
  ): Promise<{ effectivePoints: number; discount: number; accountId: string } | null> {
    const settings = await prisma.shopSettings.findUnique({
      where:  { shopId },
      select: { enableLoyaltyProgram: true, pointsRedemptionThreshold: true, pointsRedemptionValue: true },
    });
    if (!settings?.enableLoyaltyProgram) return null;

    const threshold = settings.pointsRedemptionThreshold ?? 500;
    const value     = Number(settings.pointsRedemptionValue ?? 150);
    const pointValue = threshold > 0 ? value / threshold : 0;
    if (pointValue <= 0) return null;

    const account = await prisma.customerLoyaltyAccount.findUnique({
      where:  { customerId_shopId: { customerId, shopId } },
      select: { id: true, pointsBalance: true },
    });
    if (!account) return null;

    // Never spend more than they hold, nor more than the order can absorb.
    const maxByOrder = Math.floor(preDiscountTotal / pointValue);
    const effectivePoints = Math.min(requestedPoints, account.pointsBalance, maxByOrder);

    // Must still meet the minimum redemption threshold.
    if (effectivePoints < threshold) return null;

    const discount = Math.min(
      preDiscountTotal,
      Math.round(effectivePoints * pointValue * 100) / 100,
    );
    return { effectivePoints, discount, accountId: account.id };
  },

  /** Apply a redemption inside an existing transaction (guarded decrement + ledger). */
  async redeemInTx(
    tx:   Prisma.TransactionClient,
    data: { accountId: string; points: number; orderId: string; discountValue: number },
  ): Promise<void> {
    const dec = await tx.customerLoyaltyAccount.updateMany({
      where: { id: data.accountId, pointsBalance: { gte: data.points } },
      data:  { pointsBalance: { decrement: data.points }, totalRedeemed: { increment: data.points } },
    });
    if (dec.count === 0) {
      throw new AppError("Insufficient loyalty points balance", 400);
    }
    await tx.loyaltyTransaction.create({
      data: {
        id:        crypto.randomUUID(),
        accountId: data.accountId,
        type:      "redeem",
        points:    data.points,
        orderId:   data.orderId,
        note:      `Redeemed ${data.points} points for PKR ${data.discountValue} discount`,
      },
    });
  },

  /**
   * Get customer loyalty balance + the shop's redemption config (so the
   * checkout can show "redeem X points → save PKR Y"). Always returns an
   * object: zeros if the customer has no account yet, plus the shop config.
   */
  async getCustomerBalance(
    customerId: string,
    shopId: string,
  ): Promise<{
    pointsBalance: number;
    totalEarned:   number;
    totalRedeemed: number;
    tier:          string;
    config: {
      enabled:    boolean;
      threshold:  number;
      value:      number;
      pointValue: number;
    };
  }> {
    const [account, settings] = await Promise.all([
      prisma.customerLoyaltyAccount.findUnique({
        where: { customerId_shopId: { customerId, shopId } },
      }),
      prisma.shopSettings.findUnique({
        where:  { shopId },
        select: { enableLoyaltyProgram: true, pointsRedemptionThreshold: true, pointsRedemptionValue: true },
      }),
    ]);

    const threshold = settings?.pointsRedemptionThreshold ?? 500;
    const value     = Number(settings?.pointsRedemptionValue ?? 150);
    const config = {
      enabled:    !!settings?.enableLoyaltyProgram,
      threshold,
      value,
      pointValue: threshold > 0 ? Math.round((value / threshold) * 10000) / 10000 : 0,
    };

    return {
      pointsBalance: account?.pointsBalance ?? 0,
      totalEarned:   account?.totalEarned ?? 0,
      totalRedeemed: account?.totalRedeemed ?? 0,
      tier:          calculateTier(account?.totalEarned ?? 0),
      config,
    };
  },

  /**
   * Get the rewards catalog (hardcoded for now).
   */
  async getRewardsCatalog(): Promise<Reward[]> {
    return [
      {
        id: "reward_100",
        name: "PKR 150 Discount",
        description: "Get PKR 150 off on your next order",
        pointsRequired: 100,
        icon: "🎉",
      },
      {
        id: "reward_150",
        name: "Free Regular Pizza",
        description: "Enjoy a free Regular Pizza",
        pointsRequired: 150,
        icon: "🍕",
      },
      {
        id: "reward_200",
        name: "Free Large Pizza",
        description: "Enjoy a free Large Pizza",
        pointsRequired: 200,
        icon: "🍕",
      },
      {
        id: "reward_300",
        name: "Free X-Large Pizza",
        description: "Enjoy a free X-Large Pizza",
        pointsRequired: 300,
        icon: "🍕",
      },
    ];
  },

  /**
   * Get all loyalty customers for a shop (owner dashboard).
   */
  async getShopLoyaltyCustomers(shopId: string): Promise<LoyaltyCustomer[]> {
    const accounts = await prisma.customerLoyaltyAccount.findMany({
      where: { shopId },
      include: {
        Customer: {
          select: {
            profile: {
              select: {
                fullName: true,
                user: { select: { email: true } },
              },
            },
          },
        },
      },
      orderBy: { pointsBalance: "desc" },
    });

    return accounts.map((a) => ({
      id:            a.id,
      customerId:    a.customerId,
      customerName:  a.Customer.profile?.fullName ?? null,
      customerEmail: a.Customer.profile?.user.email ?? null,
      pointsBalance: a.pointsBalance,
      totalEarned:   a.totalEarned,
      totalRedeemed: a.totalRedeemed,
      createdAt:     a.createdAt,
    }));
  },
};

// ── Helpers ──────────────────────────────────────────────────────────────────

function calculateTier(totalEarned: number): string {
  if (totalEarned >= 2000) return "platinum";
  if (totalEarned >= 1000) return "gold";
  if (totalEarned >= 500)  return "silver";
  return "bronze";
}
