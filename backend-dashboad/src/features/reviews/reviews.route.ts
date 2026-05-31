import { Router } from "express";
import { asyncHandler } from "../../utils/asyncHandler.js";
import * as ctrl from "./reviews.controller.js";

const router = Router();

// POST /api/v1/customer/reviews/:orderId — Create review (auth required)
router.post("/:orderId", asyncHandler(ctrl.createReview));

// GET /api/v1/customer/reviews/:orderId — Get my review for this order
router.get("/:orderId", asyncHandler(ctrl.getMyReview));

export default router;
