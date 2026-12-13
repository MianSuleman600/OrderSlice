import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../config/prisma.js";
import type { Prisma } from "../../../generated/prisma/client.js";
import { AppError } from "../../utils/AppError.js";
import { asyncHandler } from "../../utils/asyncHandler.js";

const router = Router();
const caseStaff = {
  role: "admin",
  OR: [{ adminAccess: null }, { adminAccess: { in: ["platform", "operations", "support"] } }],
  profile: { isNot: null },
} satisfies Prisma.UserWhereInput;
const caseSchema = z.object({
  status: z.enum(["open", "in_progress", "resolved"]).optional(),
  assignedTo: z.uuid().nullable().optional(),
  followUpAt: z.iso.datetime({ offset: true }).nullable().optional(),
  note: z.string().trim().min(1).max(2000).optional(),
  expectedUpdatedAt: z.iso.datetime({ offset: true }).nullable().optional(),
}).refine(data => data.status !== undefined || data.assignedTo !== undefined || data.followUpAt !== undefined || data.note !== undefined);

router.get("/orders/:orderId", asyncHandler(async (req, res) => {
  const id = z.uuid().parse(req.params.orderId);
  const order = await prisma.order.findUnique({
    where: { id, deletedAt: null },
    select: {
      id: true, shopId: true, status: true, orderType: true, paymentType: true, paymentStatus: true,
      totalAmount: true, createdAt: true, deliveryFee: true, rejectionReason: true,
      shop: { select: { profile: { select: { shopName: true } } } },
      items: { select: { id: true, name: true, sizeName: true, quantity: true, subtotal: true } },
      statusEvents: { select: { id: true, status: true, createdAt: true }, orderBy: { id: "asc" } },
      paymentTransactions: {
        select: { id: true, provider: true, status: true, amount: true, createdAt: true, processedAt: true },
        orderBy: { createdAt: "asc" },
      },
      adminCase: { select: { status: true, assignedTo: true, followUpAt: true, updatedAt: true } },
    },
  });
  if (!order) throw new AppError("Order not found", 404);
  const [refunds, staff] = await Promise.all([
    prisma.refund.findMany({
      where: { shopId: order.shopId, OR: [{ orderId: id }, { transaction: { orderId: id } }] },
      select: { id: true, status: true, amount: true, createdAt: true, processedAt: true },
      orderBy: { createdAt: "asc" },
    }),
    prisma.user.findMany({ where: caseStaff, select: { id: true, profile: { select: { fullName: true } } } }),
  ]);
  const { statusEvents, shop, ...details } = order;
  res.json({ success: true, data: {
    ...details,
    shopName: shop.profile?.shopName ?? "Unnamed shop",
    statusEvents: statusEvents.map(event => ({ ...event, id: event.id.toString() })),
    refunds,
    staff: staff.map(user => ({ id: user.id, name: user.profile?.fullName ?? `Admin ${user.id.slice(0, 8)}` }))
      .sort((a, b) => a.name.localeCompare(b.name)),
  } });
}));

router.get("/orders/:orderId/case-events", asyncHandler(async (req, res) => {
  const orderId = z.uuid().parse(req.params.orderId);
  const before = z.string().regex(/^\d{1,18}$/).optional().parse(req.query.before);
  const events = await prisma.orderCaseEvent.findMany({
    where: { orderId, orderCase: { order: { deletedAt: null } }, ...(before && { id: { lt: BigInt(before) } }) },
    orderBy: { id: "desc" }, take: 26,
    select: { id: true, actorName: true, note: true, changes: true, createdAt: true },
  });
  const page = events.slice(0, 25);
  res.json({ success: true, data: {
    events: page.map(event => ({ ...event, id: event.id.toString() })),
    next: events.length > page.length ? page.at(-1)!.id.toString() : null,
  } });
}));

router.patch("/orders/:orderId/case", asyncHandler(async (req, res) => {
  const orderId = z.uuid().parse(req.params.orderId);
  const input = caseSchema.parse(req.body);
  const actor = req.user!;
  const orderCase = await prisma.$transaction(async tx => {
    const [order] = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM "Order" WHERE id = ${orderId} AND "deletedAt" IS NULL FOR UPDATE`;
    if (!order) throw new AppError("Order not found", 404);
    const existing = await tx.orderAdminCase.findUnique({ where: { orderId } });
    if (input.expectedUpdatedAt !== undefined && (existing?.updatedAt.getTime() ?? null) !== (input.expectedUpdatedAt ? Date.parse(input.expectedUpdatedAt) : null)) {
      throw new AppError("This case changed. Refresh and review it before saving again.", 409);
    }
    const assigned = input.assignedTo ? await tx.user.findFirst({
      where: { id: input.assignedTo, ...caseStaff }, select: { profile: { select: { fullName: true } } },
    }) : null;
    if (input.assignedTo && !assigned) throw new AppError("Choose an eligible admin for the case", 400);

    const status = input.status ?? existing?.status ?? "open";
    const change: Prisma.InputJsonObject = {
      ...((!existing || status !== existing.status) && { status }),
      ...(input.assignedTo !== undefined && input.assignedTo !== (existing?.assignedTo ?? null) && {
        assignee: input.assignedTo ? assigned?.profile?.fullName ?? `Admin ${input.assignedTo.slice(0, 8)}` : null,
      }),
      ...(input.followUpAt !== undefined && (input.followUpAt ? Date.parse(input.followUpAt) : null) !== (existing?.followUpAt?.getTime() ?? null) && { followUpAt: input.followUpAt }),
    };
    if (existing && Object.keys(change).length === 0 && !input.note) return existing;

    const data = { status,
      ...(input.assignedTo !== undefined && { assignedTo: input.assignedTo }),
      ...(input.followUpAt !== undefined && { followUpAt: input.followUpAt ? new Date(input.followUpAt) : null }),
    };
    const saved = await tx.orderAdminCase.upsert({ where: { orderId }, create: { orderId, ...data }, update: data });
    await tx.orderCaseEvent.create({ data: {
      orderId, actorId: actor.id, actorName: actor.fullName ?? `Admin ${actor.id.slice(0, 8)}`,
      ...(input.note && { note: input.note }), changes: change,
    } });
    return saved;
  });
  res.json({ success: true, data: orderCase });
}));

export default router;
