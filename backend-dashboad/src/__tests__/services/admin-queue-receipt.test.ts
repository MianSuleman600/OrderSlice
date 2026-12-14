import { describe, expect, it, vi } from "vitest";
import support from "../../admin/support/support.service.js";
import { supportListSchema } from "../../admin/support/support.schema.js";
import { buildPaymentReceipt } from "../../features/billing/billing-receipt.service.js";

const mocks = vi.hoisted(() => ({
  findUnique: vi.fn(), groupBy: vi.fn(), findMany: vi.fn(), ticket: vi.fn(), update: vi.fn(),
}));
vi.mock("../../config/prisma.js", () => ({ prisma: {
  $transaction: (queries: Promise<unknown>[]) => Promise.all(queries),
  supportTicket: { ...mocks, findUnique: mocks.ticket },
  hybridBillingPayment: { findUnique: mocks.findUnique },
} }));

describe("support queue", () => {
  it("reports the entire queue even on an empty page and excludes closed high priority tickets", async () => {
    mocks.findMany.mockResolvedValue([]);
    mocks.groupBy.mockResolvedValue([
      { status: "open", priority: "high", _count: { _all: 51 } },
      { status: "in_progress", priority: "high", _count: { _all: 3 } },
      { status: "closed", priority: "high", _count: { _all: 4 } },
      { status: "resolved", priority: "medium", _count: { _all: 1 } },
    ]);
    expect(await support.listTickets(3, 50)).toMatchObject({
      stats: { open: 51, inReview: 3, critical: 54, resolved: 5 },
      pagination: { total: 59, totalPages: 2 }, tickets: [],
    });
    expect(mocks.findMany).toHaveBeenCalledWith(expect.objectContaining({ skip: 100, take: 50 }));
    expect(supportListSchema.safeParse({ limit: "0" }).success).toBe(false);
    expect(supportListSchema.safeParse({ page: "-1" }).success).toBe(false);
  });
  it("retains resolution on close and clears it on reopen", async () => {
    const at = new Date("2026-01-01");
    mocks.ticket.mockResolvedValue({ resolvedAt: at });
    mocks.update.mockImplementation(({ data }) => ({ ...data, createdAt: at, updatedAt: at }));
    expect((await support.updateTicket("id", { status: "closed" })).resolvedAt).toBe(at.toISOString());
    expect((await support.updateTicket("id", { status: "in_progress" })).resolvedAt).toBeNull();
  });
});

describe("shop payment receipt", () => {
  it("scopes to the shop and does not expose private metadata", async () => {
    const recordedAt = new Date("2026-12-14");
    mocks.findUnique.mockResolvedValueOnce({ recordedAt, amountPaisa: 139900, corrections: [
      { recordedAt, previousAmountPaisa: 139900, correctedAmountPaisa: 100025, reason: "internal" },
      { recordedAt, previousAmountPaisa: 100025, correctedAmountPaisa: 0 },
    ] });
    const csv = await buildPaymentReceipt("shop", "=1+1");
    expect(mocks.findUnique.mock.calls[0][0].where).toEqual({ shopId_reference: { shopId: "shop", reference: "=1+1" } });
    expect(csv).toContain("'=1+1");
    expect(csv).toContain("-398.75,1000.25");
    expect(csv).toMatch(/,,,0.00$/);
    expect(csv).not.toContain("internal");
    mocks.findUnique.mockResolvedValueOnce(null);
    await expect(buildPaymentReceipt("other", "=1+1")).rejects.toMatchObject({ statusCode: 404 });
  });
});
