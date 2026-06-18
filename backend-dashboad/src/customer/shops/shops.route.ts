// src/customer/shops/shops.route.ts
// Public routes — no authentication required.

import { Router } from "express";
import { asyncHandler } from "../../utils/asyncHandler.js";
import * as ctrl from "./shops.controller.js";
import { getAvailableTables } from "../../features/tables/tables.controller.js";
import { getShopGatewayAvailability } from "./shops.controller.js";
import { cacheResponse } from "../../middleware/responseCache.js";

const router = Router();

// List all active shops (discovery feed) — cached 30 s
router.get("/shops", cacheResponse(30), asyncHandler(ctrl.listShops));

// Get shop detail by slug — cached 60 s (profile changes rarely)
router.get("/shops/:slug", cacheResponse(60), asyncHandler(ctrl.getShopBySlug));

// Get shop menu (categories + items + variants) — cached 30 s
// Short TTL because inventory availability is ingredient-level and changes frequently
router.get("/shops/:shopId/menu", cacheResponse(30), asyncHandler(ctrl.getShopMenu));

// Get active banners for a shop — cached 60 s
router.get("/shops/:shopId/banners", cacheResponse(60), asyncHandler(ctrl.getShopBanners));

// Get available tables for a shop (dine-in)
router.get("/shops/:shopId/tables", asyncHandler(getAvailableTables));

// Get gateway availability for a shop (which payment providers are configured)
router.get("/shops/:shopId/gateway-availability", asyncHandler(getShopGatewayAvailability));

export default router;
