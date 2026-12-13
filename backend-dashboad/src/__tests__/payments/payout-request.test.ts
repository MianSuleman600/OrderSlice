/**
 * PaymentService.requestPayout
 * Rules:
 *  1. Amount must be >= platform payoutThreshold (default Rs 1000)
 *  2. Amount must not exceed available balance
 *  3. Creates PayoutRequest with bank/wallet details
 */

import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../../config/prisma.js", () => ({
  prisma: {
    $transaction: vi.fn(),
    $queryRaw: vi.fn(),
    paymentTransaction:      { findMany: vi.fn(), count: vi.fn() },
    payoutRequest:           { findMany: vi.fn(), count: vi.fn(), create: vi.fn() },
    order:                   { findMany: vi.fn() },
    platformPaymentSettings: { findFirst: vi.fn() },
  },
}));

vi.mock("../../features/payments/payment.repository.js", () => ({
  PaymentRepository: {
    getWithdrawableBalance: vi.fn(),
    getPlatformSettings: vi.fn(),
    createPayoutRequest: vi.fn(),
  },
}));

vi.mock("../../features/payments/gateway.adapter.js", () => ({
  resolveCredentials:           vi.fn(),
  checkShopGatewayAvailability: vi.fn(),
  GatewayAdapterRegistry:       { get: vi.fn() },
}));

vi.mock("../../features/payments/encryption.service.js", () => ({
  encrypt:     vi.fn((v: string) => `enc:${v}`),
  decrypt:     vi.fn((v: string) => v.replace("enc:", "")),
  safeDecrypt: vi.fn((v: string | null) => (v ? v.replace("enc:", "") : null)),
}));

import { PaymentRepository } from "../../features/payments/payment.repository.js";
import { prisma }            from "../../config/prisma.js";

const SHOP_ID  = "shop-test-1";
const BANK_DATA = {
  bankAccountName:   "Ali Khan",
  bankName:          "HBL",
  bankAccountNumber: "PK36HABB0012345678901",
};
const WALLET_DATA = {
  bankAccountName:   "Ali Khan",
  bankName:          "JazzCash",
  bankAccountNumber: "03001234567",
};

function setupBalance(available: number) {
  vi.mocked(prisma.$transaction).mockImplementation((async operation => operation(prisma)) as typeof prisma.$transaction);
  vi.mocked(PaymentRepository.getWithdrawableBalance).mockResolvedValue(available);
}

describe("PaymentService.requestPayout — threshold enforcement", () => {
  let PaymentService: typeof import("../../features/payments/payment.service.js").default;

  beforeEach(async () => {
    vi.resetAllMocks();
    const mod = await import("../../features/payments/payment.service.js");
    PaymentService = mod.default;
  });

  it("throws BELOW_PAYOUT_THRESHOLD when amount < 1000 (default threshold)", async () => {
    vi.mocked(PaymentRepository.getPlatformSettings).mockResolvedValue(null as any);
    setupBalance(5000);

    await expect(
      PaymentService.requestPayout(SHOP_ID, { amount: 500, ...BANK_DATA }),
    ).rejects.toMatchObject({ code: "BELOW_PAYOUT_THRESHOLD" });
  });

  it("throws BELOW_PAYOUT_THRESHOLD when amount < custom threshold", async () => {
    vi.mocked(PaymentRepository.getPlatformSettings).mockResolvedValue({ payoutThreshold: 2000 } as any);
    setupBalance(5000);

    await expect(
      PaymentService.requestPayout(SHOP_ID, { amount: 1500, ...BANK_DATA }),
    ).rejects.toMatchObject({ code: "BELOW_PAYOUT_THRESHOLD" });
  });

  it("allows amount exactly equal to threshold", async () => {
    vi.mocked(PaymentRepository.getPlatformSettings).mockResolvedValue({ payoutThreshold: 1000 } as any);
    setupBalance(5000);
    vi.mocked(PaymentRepository.createPayoutRequest).mockResolvedValue({ id: "po-new" } as any);

    await expect(
      PaymentService.requestPayout(SHOP_ID, { amount: 1000, ...BANK_DATA }),
    ).resolves.toBeDefined();
  });
});

describe("PaymentService.requestPayout — balance enforcement", () => {
  let PaymentService: typeof import("../../features/payments/payment.service.js").default;

  beforeEach(async () => {
    vi.resetAllMocks();
    const mod = await import("../../features/payments/payment.service.js");
    PaymentService = mod.default;
  });

  it("throws INSUFFICIENT_BALANCE when amount > available", async () => {
    vi.mocked(PaymentRepository.getPlatformSettings).mockResolvedValue({ payoutThreshold: 1000 } as any);
    setupBalance(2000); // available = 2000

    await expect(
      PaymentService.requestPayout(SHOP_ID, { amount: 3000, ...BANK_DATA }),
    ).rejects.toMatchObject({ code: "INSUFFICIENT_BALANCE" });
  });

  it("allows amount exactly equal to available balance", async () => {
    vi.mocked(PaymentRepository.getPlatformSettings).mockResolvedValue({ payoutThreshold: 1000 } as any);
    setupBalance(1500); // available = 1500
    vi.mocked(PaymentRepository.createPayoutRequest).mockResolvedValue({ id: "po-new" } as any);

    await expect(
      PaymentService.requestPayout(SHOP_ID, { amount: 1500, ...BANK_DATA }),
    ).resolves.toBeDefined();
  });
});

describe("PaymentService.requestPayout — payout creation", () => {
  let PaymentService: typeof import("../../features/payments/payment.service.js").default;

  beforeEach(async () => {
    vi.resetAllMocks();
    const mod = await import("../../features/payments/payment.service.js");
    PaymentService = mod.default;
    vi.mocked(PaymentRepository.getPlatformSettings).mockResolvedValue({ payoutThreshold: 1000 } as any);
    setupBalance(10000);
  });

  it("creates payout request with bank details", async () => {
    vi.mocked(PaymentRepository.createPayoutRequest).mockResolvedValue({
      id: "po-new", shopId: SHOP_ID, amount: 5000, status: "pending", ...BANK_DATA,
    } as any);

    const result = await PaymentService.requestPayout(SHOP_ID, { amount: 5000, ...BANK_DATA });
    expect(result.id).toBe("po-new");
    expect(prisma.$queryRaw).toHaveBeenCalledOnce();
    expect(prisma.$queryRaw).toHaveBeenCalledBefore(PaymentRepository.getWithdrawableBalance);
    expect(PaymentRepository.getWithdrawableBalance).toHaveBeenCalledBefore(PaymentRepository.createPayoutRequest);
    expect(vi.mocked(PaymentRepository.createPayoutRequest)).toHaveBeenCalledWith(
      expect.objectContaining({ shopId: SHOP_ID, amount: 5000, bankName: "HBL" }), prisma,
    );
  });

  it("creates payout request with JazzCash wallet details", async () => {
    vi.mocked(PaymentRepository.createPayoutRequest).mockResolvedValue({
      id: "po-wallet", shopId: SHOP_ID, amount: 2000, status: "pending", ...WALLET_DATA,
    } as any);

    const result = await PaymentService.requestPayout(SHOP_ID, { amount: 2000, ...WALLET_DATA });
    expect(result.id).toBe("po-wallet");
    expect(vi.mocked(PaymentRepository.createPayoutRequest)).toHaveBeenCalledWith(
      expect.objectContaining({ bankName: "JazzCash", bankAccountNumber: "03001234567" }), prisma,
    );
  });

  it("rejects amount <= 0", async () => {
    await expect(
      PaymentService.requestPayout(SHOP_ID, { amount: 0, ...BANK_DATA }),
    ).rejects.toMatchObject({ statusCode: 400 });
  });
});
