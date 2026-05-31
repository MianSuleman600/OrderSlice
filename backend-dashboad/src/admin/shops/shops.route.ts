import { Router } from "express";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { listShops, getShopById, updateAdminShopSettings, updateShopStatus, bulkShopAction } from "./shops.controller.js";

const router = Router();

router.get("/shops", asyncHandler(listShops));
router.get("/shops/:shopId", asyncHandler(getShopById));
router.patch("/shops/:shopId", asyncHandler(updateShopStatus));
router.patch("/shops/:shopId/settings", asyncHandler(updateAdminShopSettings));
router.post("/shops/bulk-action", asyncHandler(bulkShopAction));

export default router;