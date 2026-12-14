import express from "express";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { tx, transaction } = vi.hoisted(() => {
  const tx = {
    $queryRaw: vi.fn(),
    order: { findFirst: vi.fn() },
    orderAdminCase: { findUnique: vi.fn(), upsert: vi.fn() },
    orderCaseEvent: { create: vi.fn() },
    shopOnboardingCheck: { upsert: vi.fn() },
  };
  const transaction = vi.fn((fn: (tx: unknown) => unknown) => fn(tx));
  return { tx, transaction };
});

vi.mock("../../config/prisma.js", () => ({ prisma: { $transaction: transaction } }));
vi.mock("../../core/auth/auth.audit.js", () => ({ auditLog: vi.fn(), requestContext: () => ({}) }));

import orderDetails from "../../admin/orders/orderDetails.route.js";
import onboarding from "../../admin/shops/onboarding.route.js";
import { AppError } from "../../utils/AppError.js";

const orderId = "aaa9ca29-a913-49df-8313-ca7214526875";
const shopId = "429df0a4-f8c2-462e-b69e-5df327bbdf95";
const app = express();
app.use(express.json());
app.use((req, _res, next) => {
  req.user = { id: "admin-1", role: "admin", email: null, fullName: "Admin", emailVerified: true };
  next();
});
app.use(orderDetails, onboarding);
app.use((error: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  res.status(error instanceof AppError ? error.statusCode : 500).json({ message: String(error) });
});

describe("admin order and onboarding workflows", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    tx.$queryRaw.mockResolvedValue([{ id: orderId }]);
  });

  it("writes case state and its private history together", async () => {
    tx.orderAdminCase.findUnique.mockResolvedValue(null);
    tx.orderAdminCase.upsert.mockResolvedValue({ orderId, status: "in_progress" });
    await request(app).patch(`/orders/${orderId}/case`).send({
      status: "in_progress", note: "Checked with the restaurant", expectedUpdatedAt: null,
    }).expect(200);
    expect(transaction).toHaveBeenCalledOnce();
    expect(tx.orderCaseEvent.create).toHaveBeenCalledWith({ data: {
      orderId, actorId: "admin-1", actorName: "Admin", note: "Checked with the restaurant", changes: { status: "in_progress" },
    } });
  });

  it("does not overwrite a case changed in another session", async () => {
    tx.orderAdminCase.findUnique.mockResolvedValue({ updatedAt: new Date("2026-12-13T14:00:00Z") });
    await request(app).patch(`/orders/${orderId}/case`).send({ status: "resolved", expectedUpdatedAt: null }).expect(409);
    expect(tx.orderAdminCase.upsert).not.toHaveBeenCalled();
    expect(tx.orderCaseEvent.create).not.toHaveBeenCalled();
  });

  it("requires a completed order belonging to the shop before storing verification", async () => {
    tx.order.findFirst.mockResolvedValue(null);
    await request(app).put(`/shops/${shopId}/onboarding/test-order`).send({ orderId }).expect(422);
    expect(tx.order.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({
      shopId, id: orderId, status: "delivered", deletedAt: null, customerCheckout: true,
    }) }));
    expect(tx.shopOnboardingCheck.upsert).not.toHaveBeenCalled();
  });
});
