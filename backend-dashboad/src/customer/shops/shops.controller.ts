import type { Request, Response } from "express";
import customerShopService from "./shops.service.js";
import { listShopsQuerySchema, shopSlugParamsSchema, shopIdParamsSchema } from "./shops.schema.js";

export async function listShops(req: Request, res: Response) {
  const { search, cuisineType } = listShopsQuerySchema.parse(req.query);

  const query: { search?: string; cuisineType?: string } = {};
  if (search)      query.search = search;
  if (cuisineType) query.cuisineType = cuisineType;

  const shops = await customerShopService.listShops(query);

  res.json({
    success: true,
    data: { shops, count: shops.length },
  });
}

export async function getShopBySlug(req: Request, res: Response) {
  const { slug } = shopSlugParamsSchema.parse(req.params);
  const shop = await customerShopService.getShopBySlug(slug);

  res.json({ success: true, data: { shop } });
}

export async function getShopMenu(req: Request, res: Response) {
  const { shopId } = shopIdParamsSchema.parse(req.params);
  const { categories, deals } = await customerShopService.getShopMenu(shopId);

  res.json({ success: true, data: { categories, deals } });
}

export async function getShopBanners(req: Request, res: Response) {
  const { shopId } = shopIdParamsSchema.parse(req.params);
  const banners = await customerShopService.getShopBanners(shopId);

  res.json({ success: true, data: { banners } });
}
