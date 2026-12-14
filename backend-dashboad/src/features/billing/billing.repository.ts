import { Prisma } from "../../../generated/prisma/client.js";

type Db = Prisma.TransactionClient;
type BillingWindow = { startsAt: Date; endsAt: Date } | null;

export async function lockBillingAccount(db: Db, shopId: string) {
  await db.$queryRaw`SELECT "shopId" FROM "HybridBillingAccount" WHERE "shopId" = ${shopId} FOR UPDATE`;
  return db.hybridBillingAccount.findUnique({ where: { shopId } });
}

export function latestBillingCycle(db: Db, shopId: string) {
  return db.hybridBillingCycle.findFirst({ where: { shopId }, orderBy: { startsAt: "desc" } });
}

/** A billing snapshot is attached only by customer checkout. One row per order. */
export function hybridUsageRows(shopId?: string) {
  return Prisma.sql`
      SELECT b."shopId", o.id AS "orderId", b."feePaisa", completed.at,
        b."cashRefundedAt" IS NOT NULL OR (
          o."totalAmount" > 0 AND o."totalAmount" <= COALESCE((
            SELECT SUM(r.amount)
            FROM "PaymentTransaction" t
            JOIN "Refund" r ON r."transactionId" = t.id
            WHERE t."orderId" = o.id AND t."shopId" = b."shopId" AND r.status = 'succeeded'
          ), 0)
        ) AS credited
      FROM "HybridBillingOrder" b
      JOIN "Order" o ON o.id = b."orderId" AND o."shopId" = b."shopId"
      LEFT JOIN LATERAL (
        SELECT e."createdAt" AS at
        FROM "OrderStatusEvent" e
        WHERE e."orderId" = o.id AND e.status = 'delivered'
        ORDER BY e.id LIMIT 1
      ) completed ON true
      WHERE b."feePaisa" > 0 AND o.status = 'delivered' AND o."deletedAt" IS NULL
        AND (o."paymentType" IS NULL OR o."paymentType" = 'cash' OR o."paymentStatus" IN ('paid', 'refunded'))
        ${shopId ? Prisma.sql`AND b."shopId" = ${shopId}` : Prisma.empty}`;
}

export async function getUsage(db: Db, shopId: string, period: BillingWindow) {
  const [totals] = await db.$queryRaw<Array<{ orders: number; amount: number; periodOrders: number; periodAmount: number }>>`
    WITH billable AS (${hybridUsageRows(shopId)})
    SELECT COUNT(*)::int AS orders, COALESCE(SUM("feePaisa"), 0)::float8 AS amount,
      COUNT(*) FILTER (WHERE at >= ${period?.startsAt ?? null}::timestamp AND at < ${period?.endsAt ?? null}::timestamp)::int AS "periodOrders",
      COALESCE(SUM("feePaisa") FILTER (WHERE at >= ${period?.startsAt ?? null}::timestamp AND at < ${period?.endsAt ?? null}::timestamp), 0)::float8 AS "periodAmount"
    FROM billable WHERE NOT credited`;
  return totals ?? { orders: 0, amount: 0, periodOrders: 0, periodAmount: 0 };
}

export async function getBillingTotals(db: Db, shopId: string, period: BillingWindow) {
  const [cycles, payments, correctionPaisa, usage] = await Promise.all([
    db.hybridBillingCycle.aggregate({ where: { shopId }, _sum: { feePaisa: true } }),
    db.hybridBillingPayment.aggregate({ where: { shopId }, _sum: { amountPaisa: true } }),
    getPaymentCorrectionPaisa(db, shopId),
    getUsage(db, shopId, period),
  ]);
  return { subscription: cycles._sum.feePaisa ?? 0, paid: (payments._sum.amountPaisa ?? 0) + correctionPaisa, usage };
}

export async function getPaymentCorrectionPaisa(db: Db, shopId: string, paymentReference?: string) {
  const { _sum } = await db.hybridBillingPaymentCorrection.aggregate({
    where: { shopId, ...(paymentReference !== undefined && { paymentReference }) },
    _sum: { previousAmountPaisa: true, correctedAmountPaisa: true },
  });
  return (_sum.correctedAmountPaisa ?? 0) - (_sum.previousAmountPaisa ?? 0);
}
