import { z } from "zod";
import type { MediaAsset, MediaOwnerType, Prisma } from "../../../generated/prisma/client.js";
import { AppError } from "../../utils/AppError.js";
import { mediaUrl } from "./media.url.js";

export const mediaAssetIdField = z.cuid().nullable().optional();
// Existing URLs may be relative or use a legacy host. Compare them as stored.
export const legacyImageUrlField = z.string().nullable().optional();

type AssetOwner = { ownerType: MediaOwnerType; ownerId: string; allowedFolders: readonly string[] };

function invalidAsset(): AppError {
  return new AppError("This image asset is unavailable for this field.", 422, "ASSET_INVALID");
}

export async function getUsableAsset(
  tx: Prisma.TransactionClient,
  options: AssetOwner & { assetId: string },
): Promise<MediaAsset> {
  const { assetId, ownerType, ownerId, allowedFolders } = options;
  const asset = await tx.mediaAsset.findUnique({ where: { id: assetId } });
  if (!asset) throw invalidAsset();
  if (asset.ownerType !== ownerType || asset.ownerId !== ownerId) {
    throw new AppError("This image belongs to another account.", 403, "ASSET_NOT_OWNED");
  }
  if (asset.status === "DELETED" || !allowedFolders.includes(asset.folder)) throw invalidAsset();
  return asset;
}

export async function attachAsset(tx: Prisma.TransactionClient, options: AssetOwner & { assetId: string }) {
  const { assetId, ownerType, ownerId } = options;
  const asset = await getUsableAsset(tx, options);
  // Claim the row only while it is usable, including when a delete races this request.
  const attached = await tx.mediaAsset.updateManyAndReturn({
    where: { id: assetId, ownerType, ownerId, folder: asset.folder, status: { not: "DELETED" } },
    data: { status: "ATTACHED", attachedAt: asset.attachedAt ?? new Date() },
  });
  if (!attached[0]) throw invalidAsset();
  return attached[0];
}

export function assertUnchangedImageUrl(incoming: string | null | undefined, current?: string | null) {
  if (incoming !== undefined && (incoming || null) !== (current || null)) {
    throw new AppError("Choose an uploaded image using its asset ID.", 400, "USE_ASSET_ID");
  }
}

export async function resolveMediaChange(
  tx: Prisma.TransactionClient,
  owner: AssetOwner,
  input: { imageAssetId?: string | null; imageUrl?: string | null },
  current?: { imageAssetId?: string | null; imageUrl?: string | null },
) {
  assertUnchangedImageUrl(input.imageUrl, current?.imageUrl);
  if (input.imageAssetId === undefined) return { fields: {}, released: undefined };
  const asset = input.imageAssetId
    ? await attachAsset(tx, { ...owner, assetId: input.imageAssetId })
    : null;
  const imageAssetId = asset?.id ?? null;
  const imageUrl = asset ? mediaUrl(asset.baseKey, asset.width) : null;
  return {
    fields: { imageAssetId, imageUrl },
    released: current?.imageAssetId && current.imageAssetId !== imageAssetId ? current.imageAssetId : undefined,
  };
}

export async function lockMediaTarget(tx: Prisma.TransactionClient, target: string) {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${"media-target:" + target}, 0))`;
}

export { scheduleRelease } from "./media.lifecycle.js";
