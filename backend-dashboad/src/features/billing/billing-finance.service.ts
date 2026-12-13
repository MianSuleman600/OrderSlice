import { Prisma } from "../../../generated/prisma/client.js";
import { prisma } from "../../config/prisma.js";
import { hybridUsageRows } from "./billing.repository.js";
import { csvValue } from "../../utils/csv.js";

type BillingAmounts = {
  monthlyChargesPaisa: number;
  orderChargesPaisa: number;
  refundCreditsPaisa: number;
  collectedPaisa: number;
};

const empty: BillingAmounts = {
  monthlyChargesPaisa: 0, orderChargesPaisa: 0, refundCreditsPaisa: 0, collectedPaisa: 0,
};

export async function getHybridFinance(shopId?: string, db: Prisma.TransactionClient = prisma) {
  const scoped = shopId ? Prisma.sql`WHERE "shopId" = ${shopId}` : Prisma.empty;
  const rows = await db.$queryRaw<Array<BillingAmounts & { shopId: string; shopName: string }>>`
    WITH usage AS (
      SELECT "shopId", SUM("feePaisa") AS charged,
        SUM("feePaisa") FILTER (WHERE credited) AS refunded
      FROM (${hybridUsageRows(shopId)}) orders GROUP BY "shopId"
    ), subscriptions AS (
      SELECT "shopId", SUM("feePaisa") AS charged
      FROM "HybridBillingCycle" ${scoped} GROUP BY "shopId"
    ), payments AS (
      SELECT "shopId", SUM("amountPaisa") AS collected
      FROM "HybridBillingPayment" ${scoped} GROUP BY "shopId"
    )
    SELECT a."shopId", COALESCE(p."shopName", 'Unnamed shop') AS "shopName",
      COALESCE(s.charged, 0)::float8 AS "monthlyChargesPaisa",
      COALESCE(u.charged, 0)::float8 AS "orderChargesPaisa",
      COALESCE(u.refunded, 0)::float8 AS "refundCreditsPaisa",
      COALESCE(m.collected, 0)::float8 AS "collectedPaisa"
    FROM "HybridBillingAccount" a
    LEFT JOIN "ShopProfile" p ON p."shopId" = a."shopId"
    LEFT JOIN subscriptions s ON s."shopId" = a."shopId"
    LEFT JOIN usage u ON u."shopId" = a."shopId"
    LEFT JOIN payments m ON m."shopId" = a."shopId"
    ${shopId ? Prisma.sql`WHERE a."shopId" = ${shopId}` : Prisma.empty}
    ORDER BY "shopName", a."shopId"`;
  const shops = rows.map(row => {
    const chargedPaisa = row.monthlyChargesPaisa + row.orderChargesPaisa;
    const balance = chargedPaisa - row.refundCreditsPaisa - row.collectedPaisa;
    return { ...row, chargedPaisa, outstandingPaisa: Math.max(0, balance), availableCreditPaisa: Math.max(0, -balance) };
  });
  const totals = shops.reduce((total, row) => ({
    monthlyChargesPaisa: total.monthlyChargesPaisa + row.monthlyChargesPaisa,
    orderChargesPaisa: total.orderChargesPaisa + row.orderChargesPaisa,
    chargedPaisa: total.chargedPaisa + row.chargedPaisa,
    refundCreditsPaisa: total.refundCreditsPaisa + row.refundCreditsPaisa,
    collectedPaisa: total.collectedPaisa + row.collectedPaisa,
    outstandingPaisa: total.outstandingPaisa + row.outstandingPaisa,
    availableCreditPaisa: total.availableCreditPaisa + row.availableCreditPaisa,
  }), { ...empty, chargedPaisa: 0, outstandingPaisa: 0, availableCreditPaisa: 0 });
  return { shops, totals };
}

export type HybridStatementEntry = {
  reference: string;
  type: "monthly_charge" | "order_charge" | "payment";
  at: Date;
  amountPaisa: number;
  creditPaisa: number;
};

export function getHybridStatement(shopId: string, limit?: number, db: Prisma.TransactionClient = prisma) {
  return db.$queryRaw<HybridStatementEntry[]>`
    SELECT * FROM (
      SELECT "startsAt"::text AS reference, 'monthly_charge' AS type, "startsAt" AS at,
        "feePaisa" AS "amountPaisa", 0 AS "creditPaisa"
      FROM "HybridBillingCycle" WHERE "shopId" = ${shopId}
      UNION ALL
      SELECT "orderId", 'order_charge', COALESCE(at, o."updatedAt"), "feePaisa", CASE WHEN credited THEN "feePaisa" ELSE 0 END
      FROM (${hybridUsageRows(shopId)}) fees JOIN "Order" o ON o.id = fees."orderId"
      UNION ALL
      SELECT reference, 'payment', "recordedAt", "amountPaisa", 0
      FROM "HybridBillingPayment" WHERE "shopId" = ${shopId}
    ) statement ORDER BY at DESC, type, reference
    ${limit === undefined ? Prisma.empty : Prisma.sql`LIMIT ${limit}`}`;
}

export async function buildHybridStatementCsv(shopId: string) {
  const entries = await getHybridStatement(shopId);
  return [
    "type,reference,recordedAt,amountPKR,refundCreditPKR",
    ...entries.map(entry => [
      entry.type, csvValue(entry.reference), entry.at.toISOString(),
      (entry.amountPaisa / 100).toFixed(2), (entry.creditPaisa / 100).toFixed(2),
    ].join(",")),
  ].join("\n");
}
