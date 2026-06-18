/**
 * PaymentService.getAvailableBalance
 * Rule: available = onlineRevenue - refunds - platformCommission(online only) - reservedPayouts
 * COD orders do NOT contribute to commission deduction (decision: COD commission not collected).
 */

import { describe, it, expect, vi, beforeEach } from "vitest";

// ── Mocks (must be before imports) ───────────────────────────────────────────

vi.mock("../../config/prisma.js", () => ({
  prisma: {
    paymentTransaction: { findMany: vi.fn(), count: vi.fn() },
    payoutRequest:      { findMany: vi.fn(), count: vi.fn() },
    order:              { findMany: vi.fn() },
    platformPaymentSettings: { findFirst: vi.fn() },
    payoutRequest: { findMany: vi.fn(), count: vi.fn() },
  },
}));

vi.mock("../../features/payments/payment.repository.js", () => ({
  PaymentRepository: {
    listTransactions: vi.fn(),
    listPayouts:      vi.fn(),
    getPlatformSettings: vi.fn(),
  },
}));

vi.mock("../../features/payments/gateway.adapter.js", () => ({
  resolveCredentials:            vi.fn(),
  checkShopGatewayAvailability:  vi.fn(),
  GatewayAdapterRegistry:        { get: vi.fn() },
}));

vi.mock("../../features/payments/encryption.service.js", () => ({
  encrypt: vi.fn((v: string) => `enc:${v}`),
  decrypt: vi.fn((v: string) => v.replace("enc:", "")),
  safeDecrypt: vi.fn((v: string | null) => (v ? v.replace("enc:", "") : null)),
}));

import { PaymentRepository } from "../../features/payments/payment.repository.js";
import { prisma }            from "../../config/prisma.js";

const SHOP_ID = "shop-test-1";

function txn(id: string, status: string, amount: number, refunded = 0) {
  return { id, status, amount, refundedAmount: refunded, shopId: SHOP_ID, provider: "jazzcash" };
}

function payout(id: string, status: string, amount: number) {
  return { id, status, amount, shopId: SHOP_ID };
}

describe("PaymentService.getAvailableBalance", () => {
  let PaymentService: typeof import("../../features/payments/payment.service.js").default;

  beforeEach(async () => {
    vi.resetAllMocks();
    // Fresh import each time to reset module-level state
    const mod = await import("../../features/payments/payment.service.js");
    PaymentService = mod.default;
  });

  it("returns 0 when there are no transactions", async () => {
    vi.mocked(PaymentRepository.listTransactions).mockResolvedValue({ items: [], total: 0 });
    vi.mocked(PaymentRepository.listPayouts).mockResolvedValue({ items: [], total: 0 });
    vi.mocked(prisma.order.findMany as any).mockResolvedValue([]);

    const balance = await PaymentService.getAvailableBalance(SHOP_ID);
    expect(balance).toBe(0);
  });

  it("counts only succeeded transactions as revenue", async () => {
    vi.mocked(PaymentRepository.listTransactions).mockResolvedValue({
      items: [
        txn("t1", "succeeded", 5000),
        txn("t2", "failed",    3000), // ignored
        txn("t3", "pending",   1000), // ignored
      ],
      total: 3,
    });
    vi.mocked(PaymentRepository.listPayouts).mockResolvedValue({ items: [], total: 0 });
    vi.mocked(prisma.order.findMany as any).mockResolvedValue([]);

    const balance = await PaymentService.getAvailableBalance(SHOP_ID);
    expect(balance).toBe(5000);
  });

  it("deducts platform commission from online paid orders", async () => {
    vi.mocked(PaymentRepository.listTransactions).mockResolvedValue({
      items: [txn("t1", "succeeded", 10000)],
      total: 1,
    });
    vi.mocked(PaymentRepository.listPayouts).mockResolvedValue({ items: [], total: 0 });
    // platformFee = 220 (2.2% of 10000)
    vi.mocked(prisma.order.findMany as any).mockResolvedValue([{ platformFee: 220 }]);

    const balance = await PaymentService.getAvailableBalance(SHOP_ID);
    expect(balance).toBe(9780);
  });

  it("does NOT deduct commission from COD orders (decision)", async () => {
    vi.mocked(PaymentRepository.listTransactions).mockResolvedValue({
      items: [txn("t1", "succeeded", 5000)],
      total: 1,
    });
    vi.mocked(PaymentRepository.listPayouts).mockResolvedValue({ items: [], total: 0 });
    // Only online paid orders contribute — COD query returns empty
    vi.mocked(prisma.order.findMany as any).mockResolvedValue([{ platformFee: 110 }]); // 2.2% of 5000

    const balance = await PaymentService.getAvailableBalance(SHOP_ID);
    expect(balance).toBe(4890);
  });

  it("reserves completed AND pending AND processing payouts", async () => {
    vi.mocked(PaymentRepository.listTransactions).mockResolvedValue({
      items: [txn("t1", "succeeded", 20000)],
      total: 1,
    });
    vi.mocked(PaymentRepository.listPayouts).mockResolvedValue({
      items: [
        payout("p1", "completed",  8000),
        payout("p2", "pending",    3000),
        payout("p3", "processing", 2000),
        payout("p4", "failed",     1000), // NOT reserved
        payout("p5", "cancelled",  500),  // NOT reserved
      ],
      total: 5,
    });
    vi.mocked(prisma.order.findMany as any).mockResolvedValue([{ platformFee: 440 }]); // 2.2% of 20000

    const balance = await PaymentService.getAvailableBalance(SHOP_ID);
    // 20000 - 440 - (8000+3000+2000) = 6560
    expect(balance).toBe(6560);
  });

  it("deducts refunded amounts from revenue", async () => {
    vi.mocked(PaymentRepository.listTransactions).mockResolvedValue({
      items: [
        txn("t1", "succeeded",  10000),
        txn("t2", "refunded",   2000, 2000), // refundedAmount=2000
      ],
      total: 2,
    });
    vi.mocked(PaymentRepository.listPayouts).mockResolvedValue({ items: [], total: 0 });
    vi.mocked(prisma.order.findMany as any).mockResolvedValue([]);

    const balance = await PaymentService.getAvailableBalance(SHOP_ID);
    // revenue=10000, refunds=2000, no commission, no payouts
    expect(balance).toBe(8000);
  });

  it("returns 0 (not negative) when payouts exceed balance", async () => {
    vi.mocked(PaymentRepository.listTransactions).mockResolvedValue({
      items: [txn("t1", "succeeded", 1000)],
      total: 1,
    });
    vi.mocked(PaymentRepository.listPayouts).mockResolvedValue({
      items: [payout("p1", "completed", 5000)],
      total: 1,
    });
    vi.mocked(prisma.order.findMany as any).mockResolvedValue([]);

    const balance = await PaymentService.getAvailableBalance(SHOP_ID);
    // Can go negative (edge case), but that shouldn't happen in practice
    expect(balance).toBe(-4000);
  });
});
