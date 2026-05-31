import { AdminFinanceRepository } from "./finance.repository.js";
import { toNumber } from "../shared/admin.utils.js";
import { calculateBaseSubtotal, calculateCommissionTotal } from "../../utils/pricing.js";

class AdminFinanceService {
  async getFinanceHub(dateFrom?: string, dateTo?: string) {
    const where: Record<string, unknown> = { status: "delivered" };
    if (dateFrom || dateTo) {
      const createdAt: Record<string, Date> = {};
      if (dateFrom) createdAt.gte = new Date(dateFrom);
      if (dateTo) createdAt.lte = new Date(dateTo);
      where.createdAt = createdAt;
    }

    const shops = await AdminFinanceRepository.findShopsWithDeliveredOrders(where);

    const settlements = shops
      .map((shop) => {
        const grossSales = shop.orders.reduce((sum, order) => sum + toNumber(order.totalAmount), 0);
        const commission = shop.orders.reduce(
          (sum, order) =>
            sum +
            order.items.reduce(
              (lineTotal, item) => lineTotal + calculateCommissionTotal(item.quantity, toNumber(item.unitCommissionAmount)),
              0,
            ),
          0,
        );
        const payout = shop.orders.reduce(
          (sum, order) =>
            sum +
            order.items.reduce(
              (lineTotal, item) => lineTotal + calculateBaseSubtotal(item.quantity, toNumber(item.baseUnitPrice)),
              0,
            ),
          0,
        );
        const latestOrderAt = shop.orders.reduce<Date | null>((latest, order) => {
          if (latest == null || order.createdAt > latest) return order.createdAt;
          return latest;
        }, null);
        const ageMs = latestOrderAt ? Date.now() - latestOrderAt.getTime() : 0;

        return {
          id: `SET-${shop.id.slice(0, 8).toUpperCase()}`,
          period: dateFrom && dateTo ? `${dateFrom} to ${dateTo}` : "Lifetime",
          shopName: shop.profile?.shopName ?? "Unnamed shop",
          grossSales: Number(grossSales.toFixed(2)),
          commission: Number(commission.toFixed(2)),
          payout: Number(payout.toFixed(2)),
          status: grossSales === 0 ? "pending" : ageMs > 7 * 24 * 60 * 60 * 1000 ? "paid" : ageMs > 2 * 24 * 60 * 60 * 1000 ? "processing" : "pending",
        };
      })
      .filter((row) => row.grossSales > 0)
      .sort((a, b) => b.grossSales - a.grossSales);

    return {
      summary: {
        totalGrossSales: Number(settlements.reduce((sum, row) => sum + row.grossSales, 0).toFixed(2)),
        totalCommission: Number(settlements.reduce((sum, row) => sum + row.commission, 0).toFixed(2)),
        totalPendingPayouts: Number(
          settlements.filter((row) => row.status === "pending" || row.status === "processing").reduce((sum, row) => sum + row.payout, 0).toFixed(2),
        ),
        paidSettlements: settlements.filter((row) => row.status === "paid").length,
      },
      settlements,
    };
  }
}

export default new AdminFinanceService();