import type { Prisma } from "../../../generated/prisma/client.js";
import { AppError } from "../../utils/AppError.js";

export const COD_CANCELLATION_LIMIT = 2;

export function isDeliveryCash(orderType: string, paymentType?: string): boolean {
  return (orderType === "delivery" || orderType === "online") && (paymentType === "cash" || paymentType === undefined);
}

export async function inspectCheckout(
  tx: Prisma.TransactionClient,
  customerId: string,
  checkoutPhone: string | null,
  cod: boolean,
): Promise<boolean> {
  // Serialize first-order checks across concurrent requests for the same account.
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`checkout:customer:${customerId}`}, 0))`;

  if (cod) {
    if (!checkoutPhone) throw new AppError("Enter a Pakistani mobile number for cash on delivery", 422, "COD_PHONE_REQUIRED");
    // Guest sessions can share a phone. Use the normalized value for the cross-account guard.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`checkout:phone:${checkoutPhone}`}, 0))`;
    const cashDeliveries = {
      paymentType: "cash" as const,
      orderType: { in: ["delivery", "online"] as ("delivery" | "online")[] },
    };
    for (const identity of [{ checkoutPhone }, { customerId }]) {
      const statuses = await tx.order.groupBy({ by: ["status"], where: { ...cashDeliveries, ...identity }, _count: { _all: true } });
      const cancelled = statuses.find(row => row.status === "cancelled")?._count._all ?? 0;
      if (cancelled >= COD_CANCELLATION_LIMIT) {
        throw new AppError("Cash on delivery is unavailable for this number. Choose another payment method.", 409, "COD_DISABLED");
      }
      const active = statuses.some(row => row.status !== "delivered" && row.status !== "cancelled" && row.status !== "rejected");
      if (active) throw new AppError("There is already an active cash delivery for this number", 409, "COD_ALREADY_ACTIVE");
    }
  }

  const previous = await tx.order.findFirst({ where: { customerId }, select: { id: true } });
  return !previous;
}
