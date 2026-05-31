// src/features/transactions/transactions.service.ts
//
// Business logic layer — delegates DB access to the repository.

import { TransactionsRepository } from "./transactions.repository.js";
import { toNumber } from "../../admin/shared/admin.utils.js";

const formatMethod = (paymentType: string | null): string => {
  if (paymentType === "jazzcash" || paymentType === "easypaisa") return "wallet";
  return "cash";
};

class OwnerTransactionsService {
  async getTransactionsHub(shopId: string) {
    const orders = await TransactionsRepository.findOrdersWithCustomer(shopId);

    const orderTransactions = orders.map((order) => {
      const grossAmount = toNumber(order.totalAmount);
      const method = formatMethod(order.paymentType);
      const processingFee = method === "card" ? grossAmount * 0.022 : method === "wallet" ? grossAmount * 0.015 : 0;
      const status = order.status === "cancelled"
        ? (method === "card" || method === "wallet" ? "refunded" : "failed")
        : order.status === "delivered"
          ? "completed"
          : "pending";
      const netAmount = status === "completed" ? grossAmount - processingFee : status === "refunded" ? -grossAmount : 0;

      return {
        id: `TXN-${order.id.slice(0, 8).toUpperCase()}`,
        orderId: order.id,
        customer: order.customer?.profile.fullName ?? order.tableNumber ?? "Guest customer",
        dateIso: order.createdAt.toISOString(),
        method,
        kind: "order-payment",
        status,
        grossAmount: Number(grossAmount.toFixed(2)),
        processingFee: Number(processingFee.toFixed(2)),
        netAmount: Number(netAmount.toFixed(2)),
      };
    });

    const payoutBuckets = new Map<string, { gross: number; fees: number; deliveredAt: Date }>();
    for (const order of orders) {
      if (order.status !== "delivered") continue;
      const grossAmount = toNumber(order.totalAmount);
      const method = formatMethod(order.paymentType);
      const processingFee = method === "card" ? grossAmount * 0.022 : method === "wallet" ? grossAmount * 0.015 : 0;
      const key = `${order.createdAt.getUTCFullYear()}-${String(order.createdAt.getUTCMonth() + 1).padStart(2, "0")}`;
      const current = payoutBuckets.get(key) ?? { gross: 0, fees: 0, deliveredAt: order.createdAt };
      current.gross += grossAmount;
      current.fees += processingFee;
      if (order.createdAt > current.deliveredAt) current.deliveredAt = order.createdAt;
      payoutBuckets.set(key, current);
    }

    const payoutTransactions = Array.from(payoutBuckets.entries()).map(([period, row]) => ({
      id: `PAY-${period.replace('-', '')}`,
      orderId: `SETTLEMENT-${period}`,
      customer: 'Platform settlement',
      dateIso: row.deliveredAt.toISOString(),
      method: 'bank-transfer' as const,
      kind: 'payout' as const,
      status: row.deliveredAt.getTime() < Date.now() - 3 * 24 * 60 * 60 * 1000 ? 'completed' as const : 'pending' as const,
      grossAmount: Number(row.gross.toFixed(2)),
      processingFee: Number(row.fees.toFixed(2)),
      netAmount: Number((row.gross - row.fees).toFixed(2)),
    }));

    const transactions = [...orderTransactions, ...payoutTransactions].sort((a, b) =>
      new Date(b.dateIso).getTime() - new Date(a.dateIso).getTime(),
    );

    const totalVolume = transactions.reduce((sum, record) => sum + record.grossAmount, 0);
    const netSettled = transactions.filter((record) => record.status === "completed").reduce((sum, record) => sum + record.netAmount, 0);
    const pendingAmount = transactions.filter((record) => record.status === "pending").reduce((sum, record) => sum + record.grossAmount, 0);
    const failedCount = transactions.filter((record) => record.status === "failed").length;
    const successCount = transactions.filter((record) => record.status === "completed").length;
    const successRate = transactions.length > 0 ? Math.round((successCount / transactions.length) * 100) : 0;

    return {
      summary: {
        totalVolume: Number(totalVolume.toFixed(2)),
        netSettled: Number(netSettled.toFixed(2)),
        pendingAmount: Number(pendingAmount.toFixed(2)),
        failedCount,
        successRate,
      },
      transactions,
    };
  }
}

export default new OwnerTransactionsService();
