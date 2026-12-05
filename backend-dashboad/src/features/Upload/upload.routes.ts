// backend/src/features/Upload/upload.routes.ts

import { Router } from "express";
import { rateLimiter } from "../../middleware/rateLimiter.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { uploadSingleImage } from "../../utils/multer.js";
import * as uploadController from "../Upload/upload.controller.js";

const router = Router();

router.post(
  "/upload/image",
  rateLimiter({ max: 30, windowMs: 10 * 60_000, keyBy: "shopId", message: "Too many photo uploads. Please try again in a few minutes." }),
  uploadSingleImage,
  asyncHandler(uploadController.uploadImage)
);

router.delete(
  "/upload/image",
  asyncHandler(uploadController.deleteImage)
);

export default router;
