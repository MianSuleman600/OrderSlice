import { AdminFinanceRepository } from "./finance.repository.js";
import { toNumber } from "../shared/admin.utils.js";
import { prisma } from "../../config/prisma.js";
import { getHybridFinance } from "../../features/billing/billing-finance.service.js";
import { HYBRID_PLAN_ID } from "../../features/billing/billing.terms.js";

type SettlementStatus = "pending" | "processing" | "paid" | "failed";

class AdminFinanceService {
  async getFinanceHub(dateFrom?: string, dateTo?: string, shopId?: string) {
    const from = dateFrom ? new Date(dateFrom) : undefined;
    const to = dateTo ? new Date(dateTo) : undefined;
    const opts = { shopId, dateFrom: from, dateTo: to };

    // All figures below come from REAL tables aggregated in SQL:
    //  - gross revenue  -> succeeded PaymentTransactions (+ delivered cash orders)
    //  - settlement state -> PayoutRequest records (not order age)
    const [txnByShop, cashByShop, payoutByShopStatus, lastPayoutByShop] = await Promise.all([
      AdminFinanceRepository.sumSucceededTransactionsByShop(opts),
      AdminFinanceRepository.sumDeliveredCashOrdersByShop(opts),
      AdminFinanceRepository.sumPayoutsByShopAndStatus({ shopId }),
      AdminFinanceRepository.latestProcessedPayoutByShop({ shopId }),
    ]);

    // Per-shop accumulator keyed by shopId.
    type ShopAgg = {
      gross: number;
      orders: number;
      paidOut: number; // completed payouts
      pendingPayout: number; // pending + processing payouts
      hasFailedPayout: boolean;
      lastPayoutAt: Date | null;
    };
    const byShop = new Map<string, ShopAgg>();
    const ensure = (id: string): ShopAgg => {
      let agg = byShop.get(id);
      if (!agg) {
        agg = { gross: 0, orders: 0, paidOut: 0, pendingPayout: 0, hasFailedPayout: false, lastPayoutAt: null };
        byShop.set(id, agg);
      }
      return agg;
    };

    for (const row of txnByShop) {
      const agg = ensure(row.shopId);
      agg.gross += toNumber(row._sum.amount ?? 0);
      agg.orders += row._count._all;
    }
    for (const row of cashByShop) {
      const agg = ensure(row.shopId);
      agg.gross += toNumber(row._sum.totalAmount ?? 0);
      agg.orders += row._count._all;
    }
    for (const row of payoutByShopStatus) {
      const agg = ensure(row.shopId);
      const amount = toNumber(row._sum.amount ?? 0);
      if (row.status === "completed") agg.paidOut += amount;
      else if (row.status === "pending" || row.status === "processing") agg.pendingPayout += amount;
      else if (row.status === "failed") agg.hasFailedPayout = true;
    }
    for (const row of lastPayoutByShop) {
      const agg = ensure(row.shopId);
      agg.lastPayoutAt = row._max.processedAt ?? null;
    }

    const nameRows = await AdminFinanceRepository.findShopNames([...byShop.keys()]);
    const nameById = new Map(nameRows.map((r) => [r.id, r.profile?.shopName ?? "Unnamed shop"]));

    // Derive REAL settlement status from PayoutRequest state, never from order age.
    const deriveStatus = (agg: ShopAgg): SettlementStatus => {
      if (agg.pendingPayout > 0) return "processing"; // money queued/in-flight to the shop
      if (agg.paidOut > 0) return "paid"; // at least one completed payout, nothing outstanding
      if (agg.hasFailedPayout) return "failed";
      return "pending"; // revenue earned but no payout requested yet
    };

    const settlements = [...byShop.entries()]
      .map(([id, agg]) => ({
        id: `SET-${id.slice(0, 8).toUpperCase()}`,
        period: dateFrom && dateTo ? `${dateFrom} to ${dateTo}` : "Lifetime",
        shopName: nameById.get(id) ?? "Unnamed shop",
        totalAmount: Number(agg.gross.toFixed(2)),
        orders: agg.orders,
        status: deriveStatus(agg),
      }))
      .filter((row) => row.totalAmount > 0)
      .sort((a, b) => b.totalAmount - a.totalAmount);

    const aggregates = [...byShop.values()];
    const totalGrossSales = aggregates.reduce((sum, a) => sum + a.gross, 0);
    const totalOrders = aggregates.reduce((sum, a) => sum + a.orders, 0);
    // Real pending payouts = sum of pending/processing PayoutRequest amounts.
    const totalPendingPayouts = aggregates.reduce((sum, a) => sum + a.pendingPayout, 0);
    // Real settled shops = shops with a completed payout and nothing outstanding.
    const paidSettlements = aggregates.filter((a) => a.paidOut > 0 && a.pendingPayout === 0).length;

    const now = new Date();
    const [legacySubscribers, paidHybridShops, hybridBilling] = await Promise.all([
      prisma.subscription.count({ where: { status: "active", planId: { not: HYBRID_PLAN_ID }, ...(shopId ? { shopId } : {}) } }),
      prisma.hybridBillingAccount.count({ where: {
        ...(shopId ? { shopId } : {}),
        OR: [{ stopAt: null }, { stopAt: { gt: now } }],
        cycles: { some: { startsAt: { lte: now }, endsAt: { gt: now } } },
      } }),
      getHybridFinance(shopId),
    ]);

    return {
      summary: {
        totalGrossSales: Number(totalGrossSales.toFixed(2)),
        totalOrders,
        totalPendingPayouts: Number(totalPendingPayouts.toFixed(2)),
        paidSettlements,
        activeSubscriptions: legacySubscribers + paidHybridShops,
      },
      settlements,
      hybridBilling,
    };
  }
}

export default new AdminFinanceService();
