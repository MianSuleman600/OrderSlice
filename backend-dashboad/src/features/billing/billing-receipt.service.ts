import { prisma } from "../../config/prisma.js";
import { AppError } from "../../utils/AppError.js";
import { csvValue } from "../../utils/csv.js";

const pkr = (paisa: number) => (paisa / 100).toFixed(2);

export async function buildPaymentReceipt(shopId: string, reference: string) {
  const payment = await prisma.hybridBillingPayment.findUnique({
    where: { shopId_reference: { shopId, reference } },
    select: {
      recordedAt: true, amountPaisa: true,
      corrections: {
        orderBy: [{ recordedAt: "asc" }, { requestId: "asc" }],
        select: { recordedAt: true, previousAmountPaisa: true, correctedAmountPaisa: true },
      },
    },
  });
  if (!payment) throw new AppError("Payment not found for this shop", 404);

  const key = [csvValue(shopId), csvValue(reference)].join(",");
  const rows = [
    "OrderSlice payment receipt,shopId,reference,recordedAtUTC,changePKR,amountPKR",
    ["Original payment", key, payment.recordedAt.toISOString(), pkr(payment.amountPaisa), pkr(payment.amountPaisa)].join(","),
  ];
  let total = payment.amountPaisa;
  for (const change of payment.corrections) {
    const delta = change.correctedAmountPaisa - change.previousAmountPaisa;
    total += delta;
    rows.push(["Adjustment", key, change.recordedAt.toISOString(), pkr(delta), pkr(change.correctedAmountPaisa)].join(","));
  }
  rows.push(["Current payment", key, "", "", pkr(total)].join(","));
  return rows.join("\r\n");
}
