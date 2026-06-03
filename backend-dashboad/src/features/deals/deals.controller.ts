import type { Request, Response } from "express";
import { DealsService } from "./deals.service.js";
import { createDealSchema, updateDealSchema, dealParamsSchema } from "./deals.schema.js";

export const listDeals = async (req: Request, res: Response): Promise<Response> => {
  const deals = await DealsService.listDeals(req.shopId!);
  return res.json({ success: true, data: deals });
};

export const getDeal = async (req: Request, res: Response): Promise<Response> => {
  const { dealId } = dealParamsSchema.parse(req.params);
  const deal = await DealsService.getDeal(dealId, req.shopId!);
  return res.json({ success: true, data: deal });
};

export const createDeal = async (req: Request, res: Response): Promise<Response> => {
  const data = createDealSchema.parse(req.body);
  const deal = await DealsService.createDeal(req.shopId!, data);
  return res.status(201).json({ success: true, data: deal });
};

export const updateDeal = async (req: Request, res: Response): Promise<Response> => {
  const { dealId } = dealParamsSchema.parse(req.params);
  const data = updateDealSchema.parse(req.body);
  const deal = await DealsService.updateDeal(dealId, req.shopId!, data);
  return res.json({ success: true, data: deal });
};

export const deleteDeal = async (req: Request, res: Response): Promise<Response> => {
  const { dealId } = dealParamsSchema.parse(req.params);
  await DealsService.deleteDeal(dealId, req.shopId!);
  return res.json({ success: true, message: "Deal deleted" });
};

export const getActiveDeals = async (req: Request, res: Response): Promise<Response> => {
  const deals = await DealsService.getActiveDealsByShop(req.shopId!);
  return res.json({ success: true, data: deals });
};