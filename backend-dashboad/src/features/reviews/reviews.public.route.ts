import { Router } from "express";
import { asyncHandler } from "../../utils/asyncHandler.js";
import * as ctrl from "./reviews.controller.js";

const router = Router();

// GET /api/v1/reviews/shop/:shopId — Get shop reviews (public, no auth)
router.get("/shop/:shopId", asyncHandler(ctrl.getShopReviews));

// GET /api/v1/reviews/shop/:shopId/stats — Get shop rating stats (public, no auth)
router.get("/shop/:shopId/stats", asyncHandler(ctrl.getShopRatingStats));

export default router;
