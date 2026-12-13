import { Decimal } from "@prisma/client/runtime/client";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { prisma } from "../../config/prisma.js";
import { PaymentRepository } from "../../features/payments/payment.repository.js";

vi.mock("../../config/prisma.js", () => ({
  prisma: {
    paymentTransaction: { aggregate: vi.fn() },
    payoutRequest: { aggregate: vi.fn() },
    order: { aggregate: vi.fn() },
  },
}));

const SHOP_ID = "shop-test-1";

function setTotals(gross: number, refunds = 0, reserved = 0, fees = 0) {
  vi.mocked(prisma.paymentTransaction.aggregate).mockResolvedValue({
    _sum: { amount: new Decimal(gross), refundedAmount: new Decimal(refunds) },
  } as Awaited<ReturnType<typeof prisma.paymentTransaction.aggregate>>);
  vi.mocked(prisma.payoutRequest.aggregate).mockResolvedValue({
    _sum: { amount: new Decimal(reserved) },
  } as Awaited<ReturnType<typeof prisma.payoutRequest.aggregate>>);
  vi.mocked(prisma.order.aggregate).mockResolvedValue({
    _sum: { platformFee: new Decimal(fees) },
  } as Awaited<ReturnType<typeof prisma.order.aggregate>>);
}

describe("withdrawable payout balance", () => {
  beforeEach(() => vi.resetAllMocks());

  it("uses settled transactions, reserved payouts, and fees from paid orders", async () => {
    setTotals(20_000, 0, 13_000, 440);
    await expect(PaymentRepository.getWithdrawableBalance(SHOP_ID)).resolves.toBe(6560);
    expect(prisma.paymentTransaction.aggregate).toHaveBeenCalledWith({
      where: { shopId: SHOP_ID, status: { in: ["succeeded", "partially_refunded", "refunded"] } },
      _sum: { amount: true, refundedAmount: true },
    });
    expect(prisma.payoutRequest.aggregate).toHaveBeenCalledWith({
      where: { shopId: SHOP_ID, status: { in: ["completed", "pending", "processing"] } },
      _sum: { amount: true },
    });
    expect(prisma.order.aggregate).toHaveBeenCalledWith({
      where: { shopId: SHOP_ID, paymentStatus: "paid" },
      _sum: { platformFee: true },
    });
  });

  it("subtracts a refund once while retaining the captured revenue", async () => {
    setTotals(12_000, 2_000);
    await expect(PaymentRepository.getWithdrawableBalance(SHOP_ID)).resolves.toBe(10_000);
  });

  it("keeps a deficit visible to the payout dashboard", async () => {
    setTotals(1000, 0, 5000);
    await expect(PaymentRepository.getWithdrawableBalance(SHOP_ID)).resolves.toBe(-4000);
  });
});
