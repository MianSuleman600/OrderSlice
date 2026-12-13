/**
 * PaymentService — Admin payout actions
 * Covers: approvePayout, rejectPayout, batchApprovePayout
 * Critical: optimistic locking prevents double-approval
 */

import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../../config/prisma.js", () => ({
  prisma: {
    payoutRequest: {
      findUnique:        vi.fn(),
      findUniqueOrThrow: vi.fn(),
      updateMany:        vi.fn(),
      update:            vi.fn(),
    },
  },
}));

vi.mock("../../features/payments/payment.repository.js", () => ({
  PaymentRepository: {
    listTransactions: vi.fn(),
    listPayouts:      vi.fn(),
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

import { prisma }            from "../../config/prisma.js";

const PAYOUT_ID = "po-test-1";
const SHOP_ID   = "shop-test-1";

function pendingPayout(amount = 10000) {
  return { id: PAYOUT_ID, shopId: SHOP_ID, amount, status: "pending", bankAccountName: "Ali", bankName: "HBL", bankAccountNumber: "PK36HABB001" };
}

function processingPayout(amount = 10000) {
  return { ...pendingPayout(amount), status: "processing" };
}

describe("PaymentService.approvePayout", () => {
  let PaymentService: typeof import("../../features/payments/payment.service.js").default;

  beforeEach(async () => {
    vi.resetAllMocks();
    const mod = await import("../../features/payments/payment.service.js");
    PaymentService = mod.default;
  });

  it("throws PAYOUT_NOT_FOUND when payout doesn't exist", async () => {
    vi.mocked(prisma.payoutRequest.findUnique).mockResolvedValue(null);

    await expect(
      PaymentService.approvePayout(PAYOUT_ID, { processorRef: "REF-001" }),
    ).rejects.toMatchObject({ code: "PAYOUT_NOT_FOUND" });
  });

  it("throws PAYOUT_NOT_PENDING when payout is already processing", async () => {
    vi.mocked(prisma.payoutRequest.findUnique).mockResolvedValue(processingPayout() as any);

    await expect(
      PaymentService.approvePayout(PAYOUT_ID, { processorRef: "REF-001" }),
    ).rejects.toMatchObject({ code: "PAYOUT_NOT_PENDING" });
  });

  it("throws PAYOUT_NOT_PENDING when payout is completed", async () => {
    vi.mocked(prisma.payoutRequest.findUnique).mockResolvedValue({ ...pendingPayout(), status: "completed" } as any);

    await expect(
      PaymentService.approvePayout(PAYOUT_ID, { processorRef: "REF-001" }),
    ).rejects.toMatchObject({ code: "PAYOUT_NOT_PENDING" });
  });

  it("prevents double approval via optimistic locking (updateMany returns 0)", async () => {
    vi.mocked(prisma.payoutRequest.findUnique).mockResolvedValue(pendingPayout() as any);
    vi.mocked(prisma.payoutRequest.updateMany).mockResolvedValue({ count: 0 }); // another admin already claimed it

    await expect(
      PaymentService.approvePayout(PAYOUT_ID, { processorRef: "REF-001" }),
    ).rejects.toThrow(/already claimed/i);
  });

  it("succeeds and marks as completed", async () => {
    vi.mocked(prisma.payoutRequest.findUnique).mockResolvedValue(pendingPayout() as any);
    vi.mocked(prisma.payoutRequest.updateMany).mockResolvedValue({ count: 1 });
    vi.mocked(prisma.payoutRequest.findUniqueOrThrow).mockResolvedValue({ id: PAYOUT_ID, status: "completed" } as any);

    const result = await PaymentService.approvePayout(PAYOUT_ID, { processorRef: "HBL-TXN-001" });
    expect(result).toMatchObject({ status: "completed" });
    expect(prisma.payoutRequest.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: PAYOUT_ID, status: "pending" },
      data: expect.objectContaining({ status: "completed", processorRef: "HBL-TXN-001" }),
    }));
  });

  it("uses full requested amount when no override provided", async () => {
    vi.mocked(prisma.payoutRequest.findUnique).mockResolvedValue(pendingPayout(8000) as any);
    vi.mocked(prisma.payoutRequest.updateMany).mockResolvedValue({ count: 1 });
    vi.mocked(prisma.payoutRequest.findUniqueOrThrow).mockResolvedValue({ id: PAYOUT_ID, status: "completed", amount: 8000 } as any);

    await PaymentService.approvePayout(PAYOUT_ID, { processorRef: "REF-001" });
    expect(prisma.payoutRequest.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ amount: 8000 }),
    }));
  });

  it("allows override amount less than requested", async () => {
    vi.mocked(prisma.payoutRequest.findUnique).mockResolvedValue(pendingPayout(10000) as any);
    vi.mocked(prisma.payoutRequest.updateMany).mockResolvedValue({ count: 1 });
    vi.mocked(prisma.payoutRequest.findUniqueOrThrow).mockResolvedValue({ id: PAYOUT_ID, status: "completed", amount: 7000 } as any);

    await PaymentService.approvePayout(PAYOUT_ID, { processorRef: "REF-001", approvedAmount: 7000 });
    expect(prisma.payoutRequest.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ amount: 7000 }),
    }));
  });

  it("rejects override amount greater than requested", async () => {
    vi.mocked(prisma.payoutRequest.findUnique).mockResolvedValue(pendingPayout(10000) as any);

    await expect(
      PaymentService.approvePayout(PAYOUT_ID, { processorRef: "REF-001", approvedAmount: 15000 }),
    ).rejects.toMatchObject({ code: "OVERRIDE_EXCEEDS_REQUEST" });
  });

  it("includes adjustment note when amount is overridden", async () => {
    vi.mocked(prisma.payoutRequest.findUnique).mockResolvedValue(pendingPayout(10000) as any);
    vi.mocked(prisma.payoutRequest.updateMany).mockResolvedValue({ count: 1 });
    vi.mocked(prisma.payoutRequest.findUniqueOrThrow).mockResolvedValue({ id: PAYOUT_ID, status: "completed" } as any);

    await PaymentService.approvePayout(PAYOUT_ID, { processorRef: "REF-001", approvedAmount: 8000 });
    const updateCall = vi.mocked(prisma.payoutRequest.updateMany).mock.calls[0]?.[0].data;
    expect(updateCall?.notes).toMatch(/adjusted from Rs 10000 to Rs 8000/i);
  });
});

describe("PaymentService.rejectPayout", () => {
  let PaymentService: typeof import("../../features/payments/payment.service.js").default;

  beforeEach(async () => {
    vi.resetAllMocks();
    const mod = await import("../../features/payments/payment.service.js");
    PaymentService = mod.default;
  });

  it("throws PAYOUT_NOT_FOUND when payout doesn't exist", async () => {
    // Atomic claim finds no pending row → falls back to findUnique → null → NOT_FOUND
    vi.mocked(prisma.payoutRequest.updateMany).mockResolvedValue({ count: 0 });
    vi.mocked(prisma.payoutRequest.findUnique).mockResolvedValue(null);
    await expect(
      PaymentService.rejectPayout(PAYOUT_ID, "Wrong bank account"),
    ).rejects.toMatchObject({ code: "PAYOUT_NOT_FOUND" });
  });

  it("throws PAYOUT_NOT_PENDING when payout is completed", async () => {
    // Atomic claim finds no pending row → falls back to findUnique → already completed
    vi.mocked(prisma.payoutRequest.updateMany).mockResolvedValue({ count: 0 });
    vi.mocked(prisma.payoutRequest.findUnique).mockResolvedValue({ ...pendingPayout(), status: "completed" } as any);
    await expect(
      PaymentService.rejectPayout(PAYOUT_ID, "Too late"),
    ).rejects.toMatchObject({ code: "PAYOUT_NOT_PENDING" });
  });

  it("marks payout as cancelled with reason as notes", async () => {
    // Atomic claim succeeds (updateMany returns count=1), then re-reads the updated row
    vi.mocked(prisma.payoutRequest.updateMany).mockResolvedValue({ count: 1 });
    vi.mocked(prisma.payoutRequest.findUniqueOrThrow).mockResolvedValue({ id: PAYOUT_ID, status: "cancelled", notes: "Wrong IBAN format" } as any);

    const result = await PaymentService.rejectPayout(PAYOUT_ID, "Wrong IBAN format");
    expect(result).toMatchObject({ status: "cancelled" });
    // updateMany was called with the correct WHERE + data
    expect(prisma.payoutRequest.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ id: PAYOUT_ID, status: "pending" }),
        data:  expect.objectContaining({ status: "cancelled", notes: "Wrong IBAN format" }),
      }),
    );
  });
});

describe("PaymentService.batchApprovePayout", () => {
  let PaymentService: typeof import("../../features/payments/payment.service.js").default;

  beforeEach(async () => {
    vi.resetAllMocks();
    const mod = await import("../../features/payments/payment.service.js");
    PaymentService = mod.default;
  });

  it("approves all valid pending payouts", async () => {
    const ids = ["po-1", "po-2", "po-3"];

    vi.mocked(prisma.payoutRequest.findUnique).mockResolvedValue(pendingPayout() as any);
    vi.mocked(prisma.payoutRequest.updateMany).mockResolvedValue({ count: 1 });
    vi.mocked(prisma.payoutRequest.findUniqueOrThrow).mockResolvedValue({ status: "completed" } as any);

    const result = await PaymentService.batchApprovePayout(ids, "BATCH-20260613");
    expect(result.succeeded).toHaveLength(3);
    expect(result.failed).toHaveLength(0);
  });

  it("generates sequential processorRefs (BATCH-20260613-1, -2, -3)", async () => {
    const ids = ["po-1", "po-2"];
    const refs: string[] = [];

    vi.mocked(prisma.payoutRequest.findUnique).mockResolvedValue(pendingPayout() as any);
    vi.mocked(prisma.payoutRequest.updateMany).mockResolvedValue({ count: 1 });
    vi.mocked(prisma.payoutRequest.updateMany).mockImplementation(async ({ data }) => {
      refs.push(data.processorRef as string);
      return { count: 1 };
    });
    vi.mocked(prisma.payoutRequest.findUniqueOrThrow).mockResolvedValue({ status: "completed" } as any);

    await PaymentService.batchApprovePayout(ids, "BATCH-20260613");
    expect(refs).toEqual(["BATCH-20260613-1", "BATCH-20260613-2"]);
  });

  it("continues batch even when some payouts fail", async () => {
    vi.mocked(prisma.payoutRequest.findUnique)
      .mockResolvedValueOnce(pendingPayout() as any)    // po-1 → ok
      .mockResolvedValueOnce(null as any)               // po-2 → not found
      .mockResolvedValueOnce(pendingPayout() as any);   // po-3 → ok

    vi.mocked(prisma.payoutRequest.updateMany).mockResolvedValue({ count: 1 });
    vi.mocked(prisma.payoutRequest.findUniqueOrThrow).mockResolvedValue({ status: "completed" } as any);

    const result = await PaymentService.batchApprovePayout(["po-1", "po-2", "po-3"], "BATCH");
    expect(result.succeeded).toHaveLength(2);
    expect(result.failed).toHaveLength(1);
    expect(result.failed[0]).toMatchObject({ id: "po-2" });
  });

  it("reports error message for each failed payout", async () => {
    vi.mocked(prisma.payoutRequest.findUnique).mockResolvedValue(null);

    const result = await PaymentService.batchApprovePayout(["po-bad"], "BATCH");
    expect(result.failed[0]?.error).toMatch(/not found/i);
  });
});
