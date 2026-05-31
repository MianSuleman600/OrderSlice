// backend/src/features/Upload/upload.controller.ts

import type { Request, Response } from "express";
import * as UploadService from "./upload.service.js";
import { AppError } from "../../utils/AppError.js";
import { uploadQuerySchema, deleteImageSchema } from "./upload.schema.js";

// ── Upload Image ──────────────────────────────────────────────────────────────
// POST /api/v1/upload/image?folder=categories
// POST /api/v1/upload/image?folder=menu-items
//
// NOTE: shopId check is intentionally skipped here.
// Upload is a utility endpoint — the image URL gets attached to the
// category/menu item record in their own create/update calls which DO
// enforce shopId. Requiring it here would break the upload-then-save flow.

export const uploadImage = async (req: Request, res: Response) => {
  // Validate ?folder= query param
  const parsed = uploadQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    throw new AppError(
      parsed.error.issues[0]?.message ?? "Invalid query params",
      400
    );
  }

  // multer attaches the file to req.file — if missing, no file was sent
  if (!req.file) {
    throw new AppError("No file uploaded. Send a file under the key 'file'.", 400);
  }

  const result = await UploadService.uploadImage(parsed.data.folder, req.file);

  return res.status(200).json({
    success: true,
    message: "Image uploaded successfully",
    data: result, // { url: string, key: string }
  });
};

// ── Delete Image ──────────────────────────────────────────────────────────────
// DELETE /api/v1/upload/image
// Body: { key: "categories/1234567890.jpg" }

export const deleteImage = async (req: Request, res: Response) => {
  if (!req.shopId) throw new AppError("Missing shop context", 400);

  const parsed = deleteImageSchema.safeParse(req.body);
  if (!parsed.success) {
    throw new AppError(
      parsed.error.issues[0]?.message ?? "Invalid request body",
      400
    );
  }

  await UploadService.deleteImage(parsed.data.key);

  return res.status(200).json({
    success: true,
    message: "Image deleted successfully",
  });
};