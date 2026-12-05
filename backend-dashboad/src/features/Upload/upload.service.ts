import { z } from "zod";
import type { MediaOwnerType } from "../../../generated/prisma/client.js";
import { prisma } from "../../config/prisma.js";
import { supabaseAdmin } from "../../config/supabaseClient.js";
import { logger } from "../../lib/logger.js";
import { AppError } from "../../utils/AppError.js";
import { IMMUTABLE_CACHE, type MediaFolder, type MediaProfileName } from "./media.config.js";
import { processImage } from "./media.process.js";
import { reserveMediaAsset } from "./media.repository.js";
import { MEDIA_BUCKET, mediaObjectKey, mediaUrl } from "./media.url.js";
import { mediaFolderSchema } from "./upload.schema.js";

export type MediaOwner = { ownerType: MediaOwnerType; ownerId: string };
const assetIdSchema = z.cuid();

async function rollbackUpload(assetId: string, paths: string[]) {
  try {
    // Remove attempted paths as well, since a timed-out write may have reached Storage.
    const { error } = await supabaseAdmin.storage.from(MEDIA_BUCKET).remove(paths);
    if (error) throw error;
    await prisma.mediaAsset.deleteMany({ where: { id: assetId, status: "PENDING" } });
  } catch (error) {
    logger.warn({ assetId, error: error instanceof Error ? error.message : String(error) }, "Media upload rollback failed");
  }
}

export async function storeImage(
  owner: MediaOwner,
  directory: string,
  folder: MediaProfileName,
  buffer: Buffer,
  options?: { allowSmall?: boolean },
) {
  const { variants, ...metadata } = await processImage(buffer, folder, options);
  const { id: assetId, baseKey } = await reserveMediaAsset(directory, { ...owner, folder, ...metadata });

  const files = variants.map(variant => ({ ...variant, path: mediaObjectKey(baseKey, variant.width, variant.ext) }));
  const bucket = supabaseAdmin.storage.from(MEDIA_BUCKET);
  const outcomes = await Promise.allSettled(files.map(async file => {
    const { error } = await bucket.upload(file.path, file.data, {
      contentType: file.ext === "jpg" ? "image/jpeg" : "image/webp",
      cacheControl: IMMUTABLE_CACHE,
      upsert: false,
    });
    if (error) throw error;
  }));
  const failure = outcomes.find(outcome => outcome.status === "rejected");
  if (failure) {
    await rollbackUpload(assetId, files.map(file => file.path));
    throw Object.assign(new AppError("Could not upload the image. Please try again.", 502, "UPLOAD_FAILED"), { cause: failure.reason });
  }

  return {
    assetId,
    key: baseKey,
    url: mediaUrl(baseKey, metadata.width),
    width: metadata.width,
    height: metadata.height,
    bytes: metadata.bytes,
    blurhash: metadata.blurhash,
    widths: metadata.widths,
  };
}

export function uploadImage(
  owner: { shopId: string } | { customerId: string },
  folder: MediaFolder,
  file: Express.Multer.File,
) {
  if ("shopId" in owner) {
    return storeImage({ ownerType: "SHOP", ownerId: owner.shopId }, `shops/${owner.shopId}/${folder}`, folder, file.buffer);
  }
  return storeImage({ ownerType: "CUSTOMER", ownerId: owner.customerId }, `customers/${owner.customerId}/${folder}`, folder, file.buffer);
}

export function uploadCustomerAvatar(customerId: string, buffer: Buffer) {
  return storeImage({ ownerType: "CUSTOMER", ownerId: customerId }, `customers/${customerId}/general`, "avatar", buffer);
}

export function uploadAdminProfileImage(adminId: string, kind: "avatar" | "cover", buffer: Buffer) {
  const profile = kind === "avatar" ? "avatar" : "banners";
  return storeImage({ ownerType: "ADMIN", ownerId: adminId }, `admins/${adminId}/${kind}`, profile, buffer);
}

async function removeShopFiles(paths: string[]) {
  const { error } = await supabaseAdmin.storage.from(MEDIA_BUCKET).remove(paths);
  if (error) throw new AppError(`Supabase delete failed: ${error.message}`, 500);
}

export async function deleteShopImage(shopId: string, key: string): Promise<void> {
  const [scope, ownerId, folder, name, ...extra] = key.split("/");
  if (scope !== "shops" || ownerId !== shopId || !folder || !name ||
      !mediaFolderSchema.safeParse(folder).success || extra.length !== 0) {
    throw new AppError("Image not found in this shop's storage", 404);
  }

  if (/^\d+-[a-f0-9]{8}\.webp$/.test(name)) {
    const snapshot = await prisma.orderItem.findFirst({ where: { imageKey: key }, select: { id: true } });
    if (snapshot) throw new AppError("This image is used by an order.", 409, "MEDIA_IN_USE");
    return removeShopFiles([key]);
  }

  if (!assetIdSchema.safeParse(name).success) throw new AppError("Image not found in this shop's storage", 404);
  const asset = await prisma.mediaAsset.findFirst({
    where: { id: name, baseKey: key, ownerType: "SHOP", ownerId: shopId, folder },
  });
  if (!asset) throw new AppError("Image not found in this shop's storage", 404);
  if (asset.status === "DELETED") return;
  if (asset.status === "ATTACHED") throw new AppError("An attached image cannot be deleted.", 409, "MEDIA_ATTACHED");
  if (asset.status === "PENDING") {
    const claim = await prisma.mediaAsset.updateMany({
      where: { id: asset.id, status: "PENDING" },
      data: { status: "DELETED", deletedAt: new Date() },
    });
    if (claim.count === 0) {
      const latest = await prisma.mediaAsset.findUnique({ where: { id: asset.id }, select: { status: true } });
      if (latest?.status === "ATTACHED") throw new AppError("This image is no longer pending.", 409, "MEDIA_ATTACHED");
    }
  }

}
