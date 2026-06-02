import type { Request, Response } from "express";
import customerShopService from "./shops.service.js";
import { listShopsQuerySchema, shopSlugParamsSchema, shopIdParamsSchema } from "./shops.schema.js";
import { checkShopGatewayAvailability } from "../../features/payments/gateway.adapter.js";
import type { PaymentGatewayProvider } from "../../../generated/prisma/client.js";

export async function listShops(req: Request, res: Response) {
  const { search, cuisineType, limit, offset } = listShopsQuerySchema.parse(req.query);

  const query: { search?: string; cuisineType?: string; limit: number; offset: number } = {
    limit,
    offset,
  };
  if (search)      query.search = search;
  if (cuisineType) query.cuisineType = cuisineType;

  const { shops, pagination } = await customerShopService.listShops(query);

  res.json({
    // `count` is retained for backward compatibility (length of this page);
    // `pagination.total` is the full result-set count across all pages.
    success: true,
    data: { shops, count: shops.length, pagination },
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

export async function getShopGatewayAvailability(req: Request, res: Response) {
  const { shopId } = shopIdParamsSchema.parse(req.params);
  const providers: PaymentGatewayProvider[] = ["jazzcash", "easypaisa"];

  const results = await Promise.allSettled(
    providers.map(async (provider) => {
      const available = await checkShopGatewayAvailability(shopId, provider);
      return { provider, available };
    }),
  );

  const data = results.map((r) =>
    r.status === "fulfilled" ? r.value : { provider: "unknown", available: false },
  );

  res.json({ success: true, data });
}
