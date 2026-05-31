import sharp from "sharp";
import { randomUUID } from "node:crypto";
import { supabaseAdmin } from "../../config/supabaseClient.js";
import { AppError } from "../../utils/AppError.js";
import { validateImageBuffer } from "../../utils/multer.js";

const BUCKET = "shop-images";

const IMAGE_CONFIG = {
  maxWidth: 1920,
  maxHeight: 1920,
  quality: 80,
  format: "webp" as const,
} as const;

async function processImage(buffer: Buffer): Promise<Buffer> {
  const metadata = await sharp(buffer).metadata();

  if (!metadata.width || !metadata.height) {
    throw new AppError("Could not read image dimensions", 400);
  }

  if (metadata.width > 5000 || metadata.height > 5000) {
    throw new AppError(
      `Image dimensions (${metadata.width}x${metadata.height}) exceed maximum allowed (5000x5000)`,
      400,
    );
  }

  return sharp(buffer)
    .resize({
      width: Math.min(metadata.width, IMAGE_CONFIG.maxWidth),
      height: Math.min(metadata.height, IMAGE_CONFIG.maxHeight),
      fit: "inside",
      withoutEnlargement: true,
    })
    .webp({ quality: IMAGE_CONFIG.quality })
    .toBuffer();
}

export async function uploadImage(
  folder: "categories" | "menu-items" | "banners" | "general" | "shop-branding",
  file: Express.Multer.File,
): Promise<{ url: string; key: string }> {
  await validateImageBuffer(file.buffer);

  const processedBuffer = await processImage(file.buffer);

  const ext = "webp";
  const uniqueName = `${Date.now()}-${randomUUID().slice(0, 8)}.${ext}`;
  const filePath = `${folder}/${uniqueName}`;

  const { error: uploadError } = await supabaseAdmin.storage
    .from(BUCKET)
    .upload(filePath, processedBuffer, {
      contentType: "image/webp",
      upsert: false,
    });

  if (uploadError) {
    throw new AppError(`Supabase upload failed: ${uploadError.message}`, 500);
  }

  const { data: urlData } = supabaseAdmin.storage
    .from(BUCKET)
    .getPublicUrl(filePath);

  return {
    url: urlData.publicUrl,
    key: filePath,
  };
}

export async function deleteImage(key: string): Promise<void> {
  const { error } = await supabaseAdmin.storage
    .from(BUCKET)
    .remove([key]);

  if (error) {
    throw new AppError(`Supabase delete failed: ${error.message}`, 500);
  }
}
