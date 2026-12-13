import type { Request, Response } from "express";
import { QuotaService } from "../../services/quota.service.js";
import { LoyaltyService } from "../shop/loyalty.service.js";
import { balanceQuerySchema, redeemPointsSchema } from "./loyalty.schema.js";
import { AppError } from "../../utils/AppError.js";
import { auditLog, requestContext } from "../../core/auth/auth.audit.js";

// ── Customer-facing controllers ─────────────────────────────────────────────

export async function getBalance(req: Request, res: Response) {
  const { shopId } = balanceQuerySchema.parse(req.query);
  const customerId = req.user?.customerId;
  if (!customerId) throw new AppError("Customer record not found", 404);

  const balance = await LoyaltyService.getCustomerBalance(customerId, shopId);

  res.json({
    success: true,
    data: balance ?? { pointsBalance: 0, totalEarned: 0, totalRedeemed: 0, tier: "bronze" },
  });
}

export async function getRewards(_req: Request, res: Response) {
  const rewards = await LoyaltyService.getRewardsCatalog();

  res.json({ success: true, data: rewards });
}

export async function redeemPoints(req: Request, res: Response) {
  const body = redeemPointsSchema.parse(req.body);
  const customerId = req.user?.customerId;
  if (!customerId) throw new AppError("Customer record not found", 404);

  const result = await LoyaltyService.redeemPoints({
    shopId:     body.shopId,
    customerId,
    points:     body.points,
    ...(body.orderId ? { orderId: body.orderId } : {}),
  });

  const ctx = requestContext(req);
  auditLog("loyalty.redeem", {
    userId:    req.user?.id,
    shopId:    body.shopId,
    ipAddress: ctx.ipAddress,
    userAgent: ctx.userAgent,
    metadata:  { points: body.points, rewardId: body.rewardId, balanceAfter: result.balanceAfter },
  });

  res.status(200).json({ success: true, data: result });
}

// ── Owner-facing controllers ────────────────────────────────────────────────

export async function getLoyaltyStats(req: Request, res: Response) {
  if (!req.shopId) throw new AppError("Missing shop context", 400);
  await QuotaService.assertFeatureEnabled(req.shopId, "loyaltyProgram");

  const stats = await LoyaltyService.getShopLoyaltyStats(req.shopId);

  res.json({ success: true, data: stats });
}

export async function getLoyaltyCustomers(req: Request, res: Response) {
  if (!req.shopId) throw new AppError("Missing shop context", 400);
  await QuotaService.assertFeatureEnabled(req.shopId, "loyaltyProgram");

  const customers = await LoyaltyService.getShopLoyaltyCustomers(req.shopId);

  res.json({ success: true, data: customers });
}
