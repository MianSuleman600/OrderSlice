import multer from "multer";
import { fileTypeFromBuffer } from "file-type";
import type { RequestHandler } from "express";
import { AppError } from "./AppError.js";

const ALLOWED_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
];

const ALLOWED_EXTENSIONS = new Set(["jpg", "jpeg", "png", "webp", "gif"]);

// Leave room for multipart overhead below the Vercel Functions payload limit.
const MAX_FILE_SIZE_MB = process.env.VERCEL === "1" ? 4 : 5;
const MAX_FILE_SIZE = MAX_FILE_SIZE_MB * 1024 * 1024;

const UNSUPPORTED_IMAGE_MESSAGE = "Only JPEG, PNG, WebP, and GIF images are supported.";

export async function validateImageBuffer(buffer: Buffer): Promise<void> {
  const type = await fileTypeFromBuffer(buffer).catch((cause: unknown) => {
    throw Object.assign(new AppError("Could not read the image file.", 415, "UNSUPPORTED_TYPE"), { cause });
  });
  if (!type || !ALLOWED_MIME_TYPES.includes(type.mime) || !ALLOWED_EXTENSIONS.has(type.ext)) {
    throw new AppError(UNSUPPORTED_IMAGE_MESSAGE, 415, "UNSUPPORTED_TYPE");
  }
}

export const uploadMiddleware = multer({
  storage: multer.memoryStorage(),

  fileFilter: (_req, file, cb) => {
    if (ALLOWED_MIME_TYPES.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new AppError(UNSUPPORTED_IMAGE_MESSAGE, 415, "UNSUPPORTED_TYPE"));
    }
  },

  limits: {
    fileSize: MAX_FILE_SIZE,
  },
});

const parseSingleImage = uploadMiddleware.single("file");

export const uploadSingleImage: RequestHandler = (req, res, next) => {
  parseSingleImage(req, res, (error?: unknown) => {
    if (error instanceof AppError) return next(error);
    if (error instanceof multer.MulterError && error.code === "LIMIT_FILE_SIZE") {
      return next(new AppError(`Image must be ${MAX_FILE_SIZE_MB} MB or smaller.`, 413, "FILE_TOO_LARGE"));
    }
    if (error) {
      return next(Object.assign(new AppError("Could not read the multipart upload.", 400), { cause: error }));
    }
    next();
  });
};
