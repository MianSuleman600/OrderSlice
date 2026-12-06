/**
 * Defense-in-depth amount check. Gateways echo the settled amount in MINOR
 * units (paisa/cents = rupees × 100). When that field is present on a
 * signature-verified payload, it MUST equal the amount we stored for this
 * transaction — otherwise a partial/over settlement would silently flip the
 * order to "paid". An absent or malformed amount cannot authorize settlement.
 */
export function gatewayAmountMatches(
  storedAmount: { toString(): string } | number,
  reported: unknown,
  unit: "minor" | "major" = "minor",
): boolean {
  if (typeof reported !== "number" && typeof reported !== "string") return false;
  const pattern = unit === "minor" ? /^\d+$/ : /^\d+(\.\d{1,2})?$/;
  if (!pattern.test(String(reported))) return false;
  const num = Number(reported);
  if (!Number.isFinite(num)) return false;
  // Normalise both sides to minor units (paisa). JazzCash reports paisa
  // ("minor"); EasyPaisa reports rupees ("major").
  const reportedMinor = unit === "minor" ? Math.round(num) : Math.round(num * 100);
  const expectedMinor = Math.round(Number(storedAmount.toString()) * 100);
  return reportedMinor === expectedMinor;
}

export function matchesSettlement(
  tx: { provider: string; transactionId: string | null; currency: string; amount: { toString(): string } },
  data: Record<string, unknown>,
): boolean {
  const jazz = tx.provider === "jazzcash";
  const reference = jazz ? data.pp_TxnRefNo : (data.order_id ?? data.orderRef ?? data.orderRefNumber ?? data.orderRefNum);
  return !!tx.transactionId && reference === tx.transactionId &&
    (jazz ? data.pp_TxnCurrency : data.currency) === tx.currency &&
    gatewayAmountMatches(tx.amount, jazz ? data.pp_Amount : (data.transaction_amount ?? data.amount), jazz ? "minor" : "major");
}