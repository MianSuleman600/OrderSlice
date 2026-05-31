import { Router } from "express";
import { asyncHandler } from "../../utils/asyncHandler.js";
import {
  createBanner,
  deleteBanner,
  getBannerById,
  getBanners,
  updateBanner,
} from "./banners.controller.js";

const router = Router();

router.post("/banners", asyncHandler(createBanner));
router.get("/banners", asyncHandler(getBanners));
router.get("/banners/:bannerId", asyncHandler(getBannerById));
router.patch("/banners/:bannerId", asyncHandler(updateBanner));
router.delete("/banners/:bannerId", asyncHandler(deleteBanner));

export default router;
