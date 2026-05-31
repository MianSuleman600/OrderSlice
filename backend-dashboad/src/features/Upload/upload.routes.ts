// backend/src/features/Upload/upload.routes.ts

import { Router } from "express";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { uploadMiddleware } from "../../utils/multer.js"; // ← shared utility
import * as uploadController from "../Upload/upload.controller.js";

const router = Router();

router.post(
  "/upload/image",
  uploadMiddleware.single("file"),  
  asyncHandler(uploadController.uploadImage)
);

router.delete(
  "/upload/image",
  asyncHandler(uploadController.deleteImage)
);

export default router;