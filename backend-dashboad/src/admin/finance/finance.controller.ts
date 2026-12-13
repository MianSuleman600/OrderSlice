import type { Request, Response } from "express";
import financeService from "./finance.service.js";
import { AdminFinanceRepository } from "./finance.repository.js";

export const getFinanceHub = async (req: Request, res: Response) => {
  const dateFrom = req.query.dateFrom as string | undefined;
  const dateTo = req.query.dateTo as string | undefined;
  const shopId = req.query.shopId as string | undefined;
  const data = await financeService.getFinanceHub(dateFrom, dateTo, shopId);
  res.status(200).json({ success: true, data });
};

export const listFinanceShops = async (_req: Request, res: Response) => {
  const shops = await AdminFinanceRepository.listShopOptions();
  res.json({ success: true, data: shops.map(shop => ({ id: shop.id, name: shop.profile?.shopName ?? "Unnamed shop" })) });
};
