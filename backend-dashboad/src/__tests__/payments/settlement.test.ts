import { describe, expect, it } from "vitest";
import { matchesSettlement } from "../../features/payments/settlement.js";

describe("payment reconciliation", () => {
  const tx = { provider: "jazzcash", amount: 1200, transactionId: "test-ref", currency: "PKR" };
  const receipt = { pp_Amount: "120000", pp_TxnCurrency: "PKR", pp_TxnRefNo: "test-ref" };
  it("accepts matching amount, currency and reference", () => {
    expect(matchesSettlement(tx, receipt)).toBe(true);
  });
  it.each([{ pp_Amount: undefined }, { pp_Amount: "1200" }, { pp_TxnCurrency: "USD" }, { pp_TxnRefNo: "other" }])("rejects unmatched receipts", fields => {
    expect(matchesSettlement(tx, { ...receipt, ...fields })).toBe(false);
  });
});
