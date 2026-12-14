import { Router } from "express";
import { z } from "zod";
import { canAcceptHybridOrders } from "../../features/billing/billing.service.js";
import { HYBRID_PLAN_ID } from "../../features/billing/billing.terms.js";
import { prisma } from "../../config/prisma.js";
import { auditLog, requestContext } from "../../core/auth/auth.audit.js";
import type { Prisma } from "../../../generated/prisma/client.js";
import { AppError } from "../../utils/AppError.js";
import { asyncHandler } from "../../utils/asyncHandler.js";

const router = Router();

function eligibleTestOrder(shopId: string): Prisma.OrderWhereInput {
  return {
    shopId, status: "delivered", deletedAt: null,
    customerCheckout: true,
    AND: [
      { OR: [
        { paymentStatus: "paid" },
        { paymentStatus: "unpaid", OR: [{ paymentType: null }, { paymentType: "cash" }] },
      ] },
      { OR: [{ hybridBilling: null }, { hybridBilling: { cashRefundedAt: null } }] },
    ],
  };
}

router.get("/shops/:shopId/onboarding", asyncHandler(async (req, res) => {
  const shopId = z.uuid().parse(req.params.shopId);
  const shop = await prisma.shop.findUnique({
    where: { id: shopId, deletedAt: null },
    select: {
      id: true, leadId: true, status: true, isAcceptingOrders: true,
      lead: { select: { status: true } },
      settings: { select: { latitude: true, longitude: true, serviceRadiusKm: true } },
      subscription: { select: { planId: true, status: true, currentPeriodEnd: true } },
      onboardingCheck: { select: { orderId: true, verifiedAt: true } },
    },
  });
  if (!shop) throw new AppError("Shop not found", 404);
  const [publishedItems, testOrders, verifiedOrder] = await Promise.all([
    prisma.menuItem.count({ where: {
      shopId, deletedAt: null, isActive: true, category: { isActive: true },
      OR: [{ hasVariants: false }, { variants: { some: { isAvailable: true } } }],
    } }),
    prisma.order.findMany({
      where: eligibleTestOrder(shopId), orderBy: { createdAt: "desc" }, take: 10,
      select: { id: true, orderType: true, createdAt: true },
    }),
    shop.onboardingCheck ? prisma.order.findFirst({
      where: { ...eligibleTestOrder(shopId), id: shop.onboardingCheck.orderId }, select: { id: true },
    }) : null,
  ]);
  const settings = shop.settings;
  const deliveryReady = Boolean(settings && settings.latitude !== null && settings.longitude !== null
    && Math.abs(settings.latitude) <= 90 && Math.abs(settings.longitude) <= 180 && settings.serviceRadiusKm > 0);
  const billingReady = shop.subscription?.planId !== HYBRID_PLAN_ID || await canAcceptHybridOrders(shopId);
  const subscriptionActive = billingReady && Boolean(shop.subscription?.status === "active"
    && (!shop.subscription.currentPeriodEnd || shop.subscription.currentPeriodEnd > new Date()));

  res.json({ success: true, data: {
    invite: !shop.leadId ? "direct" : shop.lead?.status === "converted" ? "accepted" : "pending",
    subscriptionActive, publishedItems, deliveryReady,
    shopActive: shop.status === "active", acceptingOrders: shop.isAcceptingOrders && billingReady,
    testOrder: verifiedOrder ? shop.onboardingCheck : null,
    testOrders,
  } });
}));

router.put("/shops/:shopId/onboarding/test-order", asyncHandler(async (req, res) => {
  const shopId = z.uuid().parse(req.params.shopId);
  const { orderId } = z.object({ orderId: z.uuid() }).parse(req.body);
  const record = await prisma.$transaction(async tx => {
    const [shop] = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM "Shop" WHERE id = ${shopId} AND "deletedAt" IS NULL FOR UPDATE`;
    if (!shop) throw new AppError("Shop not found", 404);
    const order = await tx.order.findFirst({ where: { ...eligibleTestOrder(shopId), id: orderId }, select: { id: true } });
    if (!order) throw new AppError("Select a delivered customer checkout order with no refund and any online payment confirmed", 422);
    const data = { orderId, verifiedBy: req.user!.id, verifiedAt: new Date() };
    return tx.shopOnboardingCheck.upsert({ where: { shopId }, create: { shopId, ...data }, update: data });
  });
  auditLog("admin.shop.test_order_verified", {
    userId: req.user?.id, shopId, ...requestContext(req), metadata: { orderId },
  });
  res.json({ success: true, data: { orderId: record.orderId, verifiedAt: record.verifiedAt } });
}));

export default router;
