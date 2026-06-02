// src/admin/plans/plans.controller.ts
//
// HTTP handler layer — validates input, delegates to service, formats response.

import type { Request, Response } from "express";
import { AppError } from "../../utils/AppError.js";
import {
  assignPlanSchema,
  updateLimitsSchema,
  grantGraceSchema,
  shopIdParamSchema,
  createPlanSchema,
  updatePlanSchema,
} from "./plans.schema.js";
import plansService from "./plans.service.js";
import { PlanRepository } from "./plan.repository.js";

export const getTierDefaults = async (_req: Request, res: Response) => {
  const tiers = await plansService.getTierDefaults();
  res.status(200).json({ success: true, data: tiers });
};

export const listShopsWithPlans = async (_req: Request, res: Response) => {
  const data = await plansService.listShopsWithPlans();
  res.status(200).json({ success: true, data });
};

export const getShopPlan = async (req: Request, res: Response) => {
  const params = shopIdParamSchema.safeParse(req.params);
  if (!params.success) throw new AppError("Invalid shop ID", 400);

  const data = await plansService.getShopPlan(params.data.shopId);
  res.status(200).json({ success: true, data });
};

export const assignPlan = async (req: Request, res: Response) => {
  const params = shopIdParamSchema.safeParse(req.params);
  if (!params.success) throw new AppError("Invalid shop ID", 400);

  const body = assignPlanSchema.safeParse(req.body);
  if (!body.success) {
    throw new AppError(
      body.error.issues[0]?.message ?? "Invalid request body",
      400,
    );
  }

  const adminId = req.user?.id ?? "unknown";
  const data = await plansService.assignPlan(
    params.data.shopId,
    body.data,
    adminId,
  );

  res.status(200).json({
    success: true,
    message: `Plan updated to ${body.data.tier}`,
    data,
  });
};

export const updateLimits = async (req: Request, res: Response) => {
  const params = shopIdParamSchema.safeParse(req.params);
  if (!params.success) throw new AppError("Invalid shop ID", 400);

  const body = updateLimitsSchema.safeParse(req.body);
  if (!body.success) {
    throw new AppError(
      body.error.issues[0]?.message ?? "Invalid limits payload",
      400,
    );
  }

  const adminId = req.user?.id ?? "unknown";
  const data = await plansService.updateLimits(
    params.data.shopId,
    body.data,
    adminId,
  );

  res.status(200).json({ success: true, message: "Limits updated", data });
};

export const grantGrace = async (req: Request, res: Response) => {
  const params = shopIdParamSchema.safeParse(req.params);
  if (!params.success) throw new AppError("Invalid shop ID", 400);

  const body = grantGraceSchema.safeParse(req.body);
  if (!body.success) {
    throw new AppError(
      body.error.issues[0]?.message ?? "Invalid grace period payload",
      400,
    );
  }

  const adminId = req.user?.id ?? "unknown";
  const data = await plansService.grantGrace(
    params.data.shopId,
    body.data,
    adminId,
  );

  res.status(200).json({
    success: true,
    message: `Grace period granted for ${body.data.graceDays} days`,
    data,
  });
};

export const createSubscription = async (req: Request, res: Response) => {
  const params = shopIdParamSchema.safeParse(req.params);
  if (!params.success) throw new AppError("Invalid shop ID", 400);

  const { tier, billingInterval } = req.body;
  if (!tier) throw new AppError("Plan tier is required", 400);

  const data = await plansService.createSubscription(
    params.data.shopId,
    tier,
    billingInterval ?? "monthly",
  );
  res.status(201).json({ success: true, data });
};

export const cancelSubscription = async (req: Request, res: Response) => {
  const params = shopIdParamSchema.safeParse(req.params);
  if (!params.success) throw new AppError("Invalid shop ID", 400);

  const data = await plansService.cancelSubscription(params.data.shopId);
  res.status(200).json({ success: true, data });
};

export const listSubscriptions = async (_req: Request, res: Response) => {
  const data = await plansService.listSubscriptions();
  res.status(200).json({ success: true, data });
};

export const getShopSubscription = async (req: Request, res: Response) => {
  const params = shopIdParamSchema.safeParse(req.params);
  if (!params.success) throw new AppError("Invalid shop ID", 400);

  const data = await plansService.getShopSubscription(params.data.shopId);
  res.status(200).json({ success: true, data });
};

// ── Plan definition CRUD ────────────────────────────────────────────────────

export const listPlanDefinitions = async (_req: Request, res: Response) => {
  const plans = await PlanRepository.findAll();
  res.status(200).json({ success: true, data: plans });
};

export const createPlanDefinition = async (req: Request, res: Response) => {
  const body = createPlanSchema.safeParse(req.body);
  if (!body.success) {
    throw new AppError(body.error.issues[0]?.message ?? "Invalid plan data", 400);
  }

  const existing = await PlanRepository.findById(body.data.id);
  if (existing) throw new AppError(`Plan "${body.data.id}" already exists`, 409);

  const plan = await PlanRepository.upsert(body.data.id, body.data as any);
  res.status(201).json({ success: true, data: plan });
};

const planIdParam = (req: Request): string => {
  const id = req.params.planId;
  if (typeof id !== "string" || !id) throw new AppError("Invalid plan ID", 400);
  return id;
};

export const getPlanDefinition = async (req: Request, res: Response) => {
  const id = planIdParam(req);
  const plan = await PlanRepository.findById(id);
  if (!plan) throw new AppError("Plan not found", 404);
  res.status(200).json({ success: true, data: plan });
};

export const updatePlanDefinition = async (req: Request, res: Response) => {
  const id = planIdParam(req);
  const existing = await PlanRepository.findById(id);
  if (!existing) throw new AppError("Plan not found", 404);

  const body = updatePlanSchema.safeParse(req.body);
  if (!body.success) {
    throw new AppError(body.error.issues[0]?.message ?? "Invalid plan data", 400);
  }

  const plan = await PlanRepository.upsert(id, body.data as any);
  res.status(200).json({ success: true, data: plan });
};

export const deletePlanDefinition = async (req: Request, res: Response) => {
  const id = planIdParam(req);
  const existing = await PlanRepository.findById(id);
  if (!existing) throw new AppError("Plan not found", 404);

  const { prisma } = await import("../../config/prisma.js");
  const subCount = await (prisma as any).subscription.count({ where: { planId: id } });
  if (subCount > 0) {
    throw new AppError(`Cannot delete plan: ${subCount} subscription(s) still use it. Reassign them first.`, 400);
  }

  await PlanRepository.remove(id);
  res.status(200).json({ success: true, message: "Plan deleted" });
};
