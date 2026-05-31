// src/customer/cart/cart.route.ts

import { Router } from "express";
import { asyncHandler } from "../../utils/asyncHandler.js";
import * as ctrl from "./cart.controller.js";

const router = Router();

router.get("/", asyncHandler(ctrl.getCart));
router.post("/items", asyncHandler(ctrl.addItem));
router.patch("/items/:itemId", asyncHandler(ctrl.updateItem));
router.delete("/items/:itemId", asyncHandler(ctrl.removeItem));
router.delete("/", asyncHandler(ctrl.clearCart));

export default router;
