import multer from "multer";
import { fileTypeFromBuffer } from "file-type";

const ALLOWED_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
];

const ALLOWED_EXTENSIONS = new Set(["jpg", "jpeg", "png", "webp", "gif"]);

const MAX_FILE_SIZE = 5 * 1024 * 1024;

export async function validateImageBuffer(buffer: Buffer): Promise<void> {
  const type = await fileTypeFromBuffer(buffer);
  if (!type) {
    throw new Error("Cannot detect file type — upload may be corrupted or not an image");
  }
  if (!ALLOWED_MIME_TYPES.includes(type.mime)) {
    throw new Error(
      `Invalid file type "${type.mime}". Only JPEG, PNG, WebP, and GIF images are allowed.`,
    );
  }
  if (!ALLOWED_EXTENSIONS.has(type.ext)) {
    throw new Error(`Invalid file extension "${type.ext}".`);
  }
}

export const uploadMiddleware = multer({
  storage: multer.memoryStorage(),

  fileFilter: (_req, file, cb) => {
    if (ALLOWED_MIME_TYPES.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error("Only image files are allowed (jpeg, png, webp, gif)"));
    }
  },

  limits: {
    fileSize: MAX_FILE_SIZE,
  },
});
