// src/customer/shops/shops.route.ts
// Public routes — no authentication required.

import { Router } from "express";
import { asyncHandler } from "../../utils/asyncHandler.js";
import * as ctrl from "./shops.controller.js";
import { getAvailableTables } from "../../features/tables/tables.controller.js";
import { getShopGatewayAvailability } from "./shops.controller.js";

const router = Router();

// List all active shops (discovery feed)
router.get("/shops", asyncHandler(ctrl.listShops));

// Get shop detail by slug
router.get("/shops/:slug", asyncHandler(ctrl.getShopBySlug));

// Get shop menu (categories + items + variants)
router.get("/shops/:shopId/menu", asyncHandler(ctrl.getShopMenu));

// Get active banners for a shop
router.get("/shops/:shopId/banners", asyncHandler(ctrl.getShopBanners));

// Get available tables for a shop (dine-in)
router.get("/shops/:shopId/tables", asyncHandler(getAvailableTables));

// Get gateway availability for a shop (which payment providers are configured)
router.get("/shops/:shopId/gateway-availability", asyncHandler(getShopGatewayAvailability));

export default router;
