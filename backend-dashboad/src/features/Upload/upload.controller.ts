// backend/src/features/Upload/upload.controller.ts

import type { Request, Response } from "express";
import * as UploadService from "./upload.service.js";
import { AppError } from "../../utils/AppError.js";
import { uploadQuerySchema, deleteImageSchema } from "./upload.schema.js";

// ── Upload Image ──────────────────────────────────────────────────────────────
// POST /api/v1/upload/image?folder=categories
// POST /api/v1/upload/image?folder=menu-items

export const uploadImage = async (req: Request, res: Response) => {
  if (!req.shopId) throw new AppError("Missing shop context", 400);

  const folder: unknown = req.query.folder ?? req.body?.folder;
  const parsed = uploadQuerySchema.safeParse({ folder });
  if (!parsed.success) {
    throw new AppError(
      "Choose a supported upload folder.",
      400,
      "INVALID_FOLDER",
    );
  }

  // multer attaches the file to req.file — if missing, no file was sent
  if (!req.file) {
    throw new AppError("No file uploaded. Send a file under the key 'file'.", 400);
  }

  const result = await UploadService.uploadImage({ shopId: req.shopId }, parsed.data.folder, req.file);

  return res.status(200).json({
    success: true,
    message: "Image uploaded successfully",
    data: result,
  });
};

// ── Delete Image ──────────────────────────────────────────────────────────────
// DELETE /api/v1/upload/image
// The key comes from the upload response.

export const deleteImage = async (req: Request, res: Response) => {
  if (!req.shopId) throw new AppError("Missing shop context", 400);

  const parsed = deleteImageSchema.safeParse(req.body);
  if (!parsed.success) {
    throw new AppError(
      parsed.error.issues[0]?.message ?? "Invalid request body",
      400
    );
  }

  await UploadService.deleteShopImage(req.shopId, parsed.data.key);

  return res.status(200).json({
    success: true,
    message: "Image deleted successfully",
  });
};
