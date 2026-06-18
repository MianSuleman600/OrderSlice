import { Router } from "express";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { getShopProfile, updateOrderIntake, updateShopProfile, getTaxDeliverySettings, updateTaxDeliverySettings, getShopActivityLog } from "./shop.controller.js";
import { requireRole, requireShop } from "../../core/auth/auth.middleware.js";
import * as loyaltyCtrl from "../loyalty/loyalty.controller.js";

const router = Router();

router.use(requireRole("owner"));
router.use(requireShop);

router.get("/shop/profile", asyncHandler(getShopProfile));
router.patch("/shop/profile", asyncHandler(updateShopProfile));
router.patch("/shop/settings/order-intake", asyncHandler(updateOrderIntake));
router.get("/shop/settings/tax-delivery", asyncHandler(getTaxDeliverySettings));
router.patch("/shop/settings/tax-delivery", asyncHandler(updateTaxDeliverySettings));

// Activity log
router.get("/shop/activity", asyncHandler(getShopActivityLog));

// Loyalty owner routes
router.get("/loyalty/stats",     asyncHandler(loyaltyCtrl.getLoyaltyStats));
router.get("/loyalty/customers", asyncHandler(loyaltyCtrl.getLoyaltyCustomers));

export default router;
