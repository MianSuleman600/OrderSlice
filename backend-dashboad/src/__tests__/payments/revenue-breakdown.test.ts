/**
 * GET /owner/payments/revenue-breakdown
 * Aggregates revenue by payment type: COD (delivered cash orders) + JazzCash + EasyPaisa transactions.
 * COD commission is NOT collected — this is a read-only breakdown for the shop owner's awareness.
 */

import { describe, it, expect, vi, beforeEach } from "vitest";
import type { Request, Response } from "express";

// ── Mocks ─────────────────────────────────────────────────────────────────────

const mockPrisma = {
  order:              { aggregate: vi.fn() },
  paymentTransaction: { aggregate: vi.fn() },
};

vi.mock("../../config/prisma.js", () => ({ prisma: mockPrisma }));

vi.mock("../../features/payments/payment.repository.js", () => ({
  PaymentRepository: {
    listTransactions:    vi.fn(),
    listPayouts:         vi.fn(),
    getPlatformSettings: vi.fn(),
    createPayoutRequest: vi.fn(),
    updatePayout:        vi.fn(),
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

// ── Helper: build mock req/res ────────────────────────────────────────────────

function makeReqRes(shopId = "shop-1") {
  const json = vi.fn();
  const status = vi.fn().mockReturnThis();
  const req = { shopId } as unknown as Request;
  const res = { status, json, statusCode: 200 } as unknown as Response;
  // Simulate res.status(200).json(...)
  (res as any).status = (code: number) => { (res as any).statusCode = code; return res; };
  (res as any).json = json;
  return { req, res, json };
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describe("getRevenueBreakdown controller", () => {
  let getRevenueBreakdown: (req: Request, res: Response) => Promise<void>;

  beforeEach(async () => {
    vi.resetAllMocks();
    const mod = await import("../../features/payments/payment.controller.js");
    getRevenueBreakdown = mod.getRevenueBreakdown;
  });

  it("returns correct COD revenue from delivered cash orders", async () => {
    mockPrisma.order.aggregate.mockResolvedValue({ _sum: { totalAmount: 45000 }, _count: { id: 23 } });
    mockPrisma.paymentTransaction.aggregate.mockResolvedValue({ _sum: { amount: 0 }, _count: { id: 0 } });

    const { req, res, json } = makeReqRes();
    await getRevenueBreakdown(req, res);

    const data = json.mock.calls[0]?.[0]?.data;
    expect(data.cod.revenue).toBe(45000);
    expect(data.cod.count).toBe(23);
  });

  it("returns correct JazzCash revenue from succeeded transactions", async () => {
    mockPrisma.order.aggregate.mockResolvedValue({ _sum: { totalAmount: 0 }, _count: { id: 0 } });
    // First call = jazzcash, second = easypaisa
    mockPrisma.paymentTransaction.aggregate
      .mockResolvedValueOnce({ _sum: { amount: 52000 }, _count: { id: 28 } }) // jazzcash
      .mockResolvedValueOnce({ _sum: { amount: 0 },     _count: { id: 0  } }); // easypaisa

    const { req, res, json } = makeReqRes();
    await getRevenueBreakdown(req, res);

    const data = json.mock.calls[0]?.[0]?.data;
    expect(data.jazzcash.revenue).toBe(52000);
    expect(data.jazzcash.count).toBe(28);
  });

  it("returns correct EasyPaisa revenue", async () => {
    mockPrisma.order.aggregate.mockResolvedValue({ _sum: { totalAmount: 0 }, _count: { id: 0 } });
    mockPrisma.paymentTransaction.aggregate
      .mockResolvedValueOnce({ _sum: { amount: 0 },     _count: { id: 0  } }) // jazzcash
      .mockResolvedValueOnce({ _sum: { amount: 23000 }, _count: { id: 9  } }); // easypaisa

    const { req, res, json } = makeReqRes();
    await getRevenueBreakdown(req, res);

    const data = json.mock.calls[0]?.[0]?.data;
    expect(data.easypaisa.revenue).toBe(23000);
    expect(data.easypaisa.count).toBe(9);
  });

  it("returns zeros when shop has no orders or transactions", async () => {
    mockPrisma.order.aggregate.mockResolvedValue({ _sum: { totalAmount: null }, _count: { id: 0 } });
    mockPrisma.paymentTransaction.aggregate.mockResolvedValue({ _sum: { amount: null }, _count: { id: 0 } });

    const { req, res, json } = makeReqRes();
    await getRevenueBreakdown(req, res);

    const data = json.mock.calls[0]?.[0]?.data;
    expect(data.cod.revenue).toBe(0);
    expect(data.jazzcash.revenue).toBe(0);
    expect(data.easypaisa.revenue).toBe(0);
  });

  it("queries COD with correct filter: paymentType=cash AND status=delivered", async () => {
    mockPrisma.order.aggregate.mockResolvedValue({ _sum: { totalAmount: 0 }, _count: { id: 0 } });
    mockPrisma.paymentTransaction.aggregate.mockResolvedValue({ _sum: { amount: 0 }, _count: { id: 0 } });

    const { req, res } = makeReqRes("shop-xyz");
    await getRevenueBreakdown(req, res);

    expect(mockPrisma.order.aggregate).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          shopId:      "shop-xyz",
          paymentType: "cash",
          status:      "delivered",
        }),
      }),
    );
  });

  it("queries JazzCash transactions with provider=jazzcash AND status=succeeded", async () => {
    mockPrisma.order.aggregate.mockResolvedValue({ _sum: { totalAmount: 0 }, _count: { id: 0 } });
    mockPrisma.paymentTransaction.aggregate.mockResolvedValue({ _sum: { amount: 0 }, _count: { id: 0 } });

    const { req, res } = makeReqRes("shop-xyz");
    await getRevenueBreakdown(req, res);

    expect(mockPrisma.paymentTransaction.aggregate).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          shopId:   "shop-xyz",
          provider: "jazzcash",
          status:   "succeeded",
        }),
      }),
    );
  });

  it("runs all 3 aggregations in parallel (Promise.all)", async () => {
    let concurrentCount = 0;
    let maxConcurrent   = 0;

    const delayedAggregate = vi.fn(async () => {
      concurrentCount++;
      maxConcurrent = Math.max(maxConcurrent, concurrentCount);
      await new Promise((r) => setTimeout(r, 10));
      concurrentCount--;
      return { _sum: { totalAmount: 0, amount: 0 }, _count: { id: 0 } };
    });

    mockPrisma.order.aggregate              = delayedAggregate;
    mockPrisma.paymentTransaction.aggregate = delayedAggregate;

    const { req, res } = makeReqRes();
    await getRevenueBreakdown(req, res);

    // All 3 ran concurrently
    expect(maxConcurrent).toBe(3);
  });

  it("throws AppError when shopId is missing", async () => {
    const req = {} as unknown as Request; // no shopId
    const res = {} as unknown as Response;

    await expect(getRevenueBreakdown(req, res)).rejects.toMatchObject({ statusCode: 400 });
  });
});

describe("Transaction filter — provider query param", () => {
  let listTransactionsCtrl: (req: Request, res: Response) => Promise<void>;

  beforeEach(async () => {
    vi.resetAllMocks();
    const mod = await import("../../features/payments/payment.controller.js");
    listTransactionsCtrl = mod.listTransactions;
  });

  it("passes provider=jazzcash to service when query param set", async () => {
    const { PaymentRepository } = await import("../../features/payments/payment.repository.js");
    vi.mocked(PaymentRepository.listTransactions).mockResolvedValue({ items: [], total: 0 });

    const json   = vi.fn();
    const req    = { shopId: "shop-1", query: { provider: "jazzcash", limit: "15", offset: "0" } } as unknown as Request;
    const res    = { status: vi.fn().mockReturnThis(), json } as unknown as Response;

    await listTransactionsCtrl(req, res);

    expect(PaymentRepository.listTransactions).toHaveBeenCalledWith(
      "shop-1",
      expect.objectContaining({ provider: "jazzcash" }),
    );
  });

  it("does not filter by provider when query param is absent", async () => {
    const { PaymentRepository } = await import("../../features/payments/payment.repository.js");
    vi.mocked(PaymentRepository.listTransactions).mockResolvedValue({ items: [], total: 0 });

    const json = vi.fn();
    const req  = { shopId: "shop-1", query: { limit: "15", offset: "0" } } as unknown as Request;
    const res  = { status: vi.fn().mockReturnThis(), json } as unknown as Response;

    await listTransactionsCtrl(req, res);

    expect(PaymentRepository.listTransactions).toHaveBeenCalledWith(
      "shop-1",
      expect.objectContaining({ provider: undefined }),
    );
  });
});
