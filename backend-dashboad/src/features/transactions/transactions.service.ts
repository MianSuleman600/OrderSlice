// src/features/transactions/transactions.service.ts
//
// Builds the owner transaction hub from REAL records (no fabricated fees):
//   - online payments  → PaymentTransaction (real status + amount + refund)
//   - cash payments    → Order (no gateway ledger exists for cash)
//   - settlements      → PayoutRequest
// "Processing fee" uses the order's real platformFee, not an invented percentage.

import { TransactionsRepository } from "./transactions.repository.js";
import { toNumber } from "../../admin/shared/admin.utils.js";

type HubStatus = "completed" | "pending" | "failed" | "refunded";

interface HubTransaction {
  id: string;
  orderId: string | null;
  customer: string;
  dateIso: string;
  method: "wallet" | "cash" | "bank-transfer";
  kind: "order-payment" | "payout";
  status: HubStatus;
  grossAmount: number;
  processingFee: number;
  netAmount: number;
}

/** Maps the real gateway transaction status to the hub's display status. */
function mapPaymentStatus(status: string): HubStatus {
  switch (status) {
    case "succeeded":
      return "completed";
    case "refunded":
    case "partially_refunded":
      return "refunded";
    case "failed":
    case "cancelled":
      return "failed";
    default:
      return "pending"; // pending / processing / unknown
  }
}

/** Maps a cash order's lifecycle to a payment status. */
function mapCashOrderStatus(orderStatus: string): HubStatus {
  if (orderStatus === "delivered") return "completed";
  if (orderStatus === "cancelled") return "failed";
  return "pending";
}

function mapPayoutStatus(status: string): HubStatus {
  if (status === "completed") return "completed";
  if (status === "failed" || status === "cancelled" || status === "rejected") return "failed";
  return "pending"; // pending / processing
}

class OwnerTransactionsService {
  async getTransactionsHub(shopId: string) {
    const [payments, cashOrders, payouts] = await Promise.all([
      TransactionsRepository.findPaymentTransactions(shopId),
      TransactionsRepository.findCashOrders(shopId),
      TransactionsRepository.findPayouts(shopId),
    ]);

    // ── Online (gateway) payments — real records ────────────────────────────
    const onlineTransactions: HubTransaction[] = payments.map((p) => {
      const gross = toNumber(p.amount);
      const status = mapPaymentStatus(p.status);
      const fee = p.order ? toNumber(p.order.platformFee) : 0;
      const refunded = toNumber(p.refundedAmount);
      const net =
        status === "completed" ? gross - fee
          : status === "refunded" ? -(refunded || gross)
            : 0;
      return {
        id: `TXN-${p.id.slice(0, 8).toUpperCase()}`,
        orderId: p.orderId,
        customer: p.customer?.profile?.fullName ?? "Online customer",
        dateIso: (p.processedAt ?? p.createdAt).toISOString(),
        method: "wallet",
        kind: "order-payment",
        status,
        grossAmount: Number(gross.toFixed(2)),
        processingFee: Number(fee.toFixed(2)),
        netAmount: Number(net.toFixed(2)),
      };
    });

    // ── Cash payments — derived from orders (no gateway ledger) ─────────────
    const cashTransactions: HubTransaction[] = cashOrders.map((order) => {
      const gross = toNumber(order.totalAmount);
      const status = mapCashOrderStatus(order.status);
      const fee = toNumber(order.platformFee);
      const net = status === "completed" ? gross - fee : 0;
      return {
        id: `CASH-${order.id.slice(0, 8).toUpperCase()}`,
        orderId: order.id,
        customer: order.customer?.profile?.fullName ?? order.tableNumber ?? "Walk-in customer",
        dateIso: order.createdAt.toISOString(),
        method: "cash",
        kind: "order-payment",
        status,
        grossAmount: Number(gross.toFixed(2)),
        processingFee: Number(fee.toFixed(2)),
        netAmount: Number(net.toFixed(2)),
      };
    });

    // ── Settlements / withdrawals — real payout requests ────────────────────
    const payoutTransactions: HubTransaction[] = payouts.map((p) => {
      const gross = toNumber(p.amount);
      const status = mapPayoutStatus(p.status);
      return {
        id: `PAY-${p.id.slice(0, 8).toUpperCase()}`,
        orderId: null,
        customer: `Payout · ${p.bankName}`,
        dateIso: (p.processedAt ?? p.createdAt).toISOString(),
        method: "bank-transfer",
        kind: "payout",
        status,
        grossAmount: Number(gross.toFixed(2)),
        processingFee: 0,
        netAmount: Number(gross.toFixed(2)),
      };
    });

    const transactions = [...onlineTransactions, ...cashTransactions, ...payoutTransactions].sort(
      (a, b) => new Date(b.dateIso).getTime() - new Date(a.dateIso).getTime(),
    );

    // ── Summary (over payment transactions only; payouts are outflows) ──────
    const payments_ = transactions.filter((t) => t.kind === "order-payment");
    const totalVolume = payments_.reduce((sum, t) => sum + t.grossAmount, 0);
    const netSettled = payments_
      .filter((t) => t.status === "completed")
      .reduce((sum, t) => sum + t.netAmount, 0);
    const pendingAmount = payments_
      .filter((t) => t.status === "pending")
      .reduce((sum, t) => sum + t.grossAmount, 0);
    const failedCount = payments_.filter((t) => t.status === "failed").length;
    const successCount = payments_.filter((t) => t.status === "completed").length;
    const successRate = payments_.length > 0 ? Math.round((successCount / payments_.length) * 100) : 0;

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
