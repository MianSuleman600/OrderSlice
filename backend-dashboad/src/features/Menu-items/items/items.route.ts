// src/features/Menu-items/MenuItem/menuItem.route.ts

import { Router } from "express";
import { asyncHandler } from "../../../utils/asyncHandler.js";
import * as MenuItemController from "./items.controller.js";

const router = Router();

router.post("/",              asyncHandler(MenuItemController.createMenuItem));
router.get("/",               asyncHandler(MenuItemController.getMenuItems));
router.get("/:menuItemId",    asyncHandler(MenuItemController.getMenuItemById));
router.patch("/:menuItemId",  asyncHandler(MenuItemController.updateMenuItem));
router.delete("/:menuItemId", asyncHandler(MenuItemController.deleteMenuItem));

router.post("/:menuItemId/variants",                    asyncHandler(MenuItemController.addVariant));
router.patch("/:menuItemId/variants/:variantId",        asyncHandler(MenuItemController.updateVariant));
router.delete("/:menuItemId/variants/:variantId",       asyncHandler(MenuItemController.deleteVariant));

export default router;