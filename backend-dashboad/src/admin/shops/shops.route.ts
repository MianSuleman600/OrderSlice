import { Router } from "express";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { listShops, getShopById, updateAdminShopSettings, updateShopStatus, bulkShopAction, getShopLoyaltyConfig, updateShopLoyaltyConfig } from "./shops.controller.js";
import onboardingRouter from "./onboarding.route.js";

const router = Router();

router.get("/shops", asyncHandler(listShops));
router.use(onboardingRouter);
router.get("/shops/:shopId", asyncHandler(getShopById));
router.patch("/shops/:shopId", asyncHandler(updateShopStatus));
router.patch("/shops/:shopId/settings", asyncHandler(updateAdminShopSettings));
router.get("/shops/:shopId/loyalty", asyncHandler(getShopLoyaltyConfig));
router.patch("/shops/:shopId/loyalty", asyncHandler(updateShopLoyaltyConfig));
router.post("/shops/bulk-action", asyncHandler(bulkShopAction));

export default router;
