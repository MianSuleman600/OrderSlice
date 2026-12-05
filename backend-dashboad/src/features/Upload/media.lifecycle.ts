import type { Prisma } from "../../../generated/prisma/client.js";
import { prisma } from "../../config/prisma.js";
import { logger } from "../../lib/logger.js";

const liveLinks = {
  OR: [
    { menuItems: { some: { deletedAt: null } } },
    { categories: { some: {} } },
    { shopLogos: { some: {} } },
    { shopBanners: { some: {} } },
    { banners: { some: {} } },
    { deals: { some: {} } },
    { avatars: { some: {} } },
    { notifications: { some: {} } },
  ],
} satisfies Prisma.MediaAssetWhereInput;

export async function lockMediaAsset(tx: Prisma.TransactionClient, id: string) {
  await tx.$queryRaw`SELECT id FROM "MediaAsset" WHERE id = ${id} FOR UPDATE`;
}

export async function scheduleRelease(assetId?: string | null) {
  if (!assetId) return;
  try {
    await prisma.$transaction(async tx => {
      // Attachment locks the same row before writing the reference.
      await lockMediaAsset(tx, assetId);
      await tx.mediaAsset.updateMany({
        where: { id: assetId, status: "ATTACHED", NOT: liveLinks },
        data: { status: "DELETED", deletedAt: new Date() },
      });
    });
  } catch (err) {
    logger.error({ err, assetId }, "Media release failed; nightly cleanup will retry");
  }
}

export async function releaseClosedShopMedia(tx: Prisma.TransactionClient, shopIds: string[]) {
  await tx.mediaAsset.updateMany({
    where: { ownerType: "SHOP", ownerId: { in: shopIds }, status: { not: "DELETED" } },
    data: { status: "DELETED", deletedAt: new Date() },
  });
}
export async function restoreShopMedia(tx: Prisma.TransactionClient, shopIds: string[]) {
  await tx.mediaAsset.updateMany({
    where: { ownerType: "SHOP", ownerId: { in: shopIds }, status: "DELETED", ...liveLinks },
    data: { status: "ATTACHED", deletedAt: null },
  });
}

export async function reconcileMediaReleases() {
  // Recover post-commit releases and cover shops soft-deleted outside the admin status route.
  await prisma.$executeRaw`
    WITH inactive_shops AS MATERIALIZED (
      SELECT id FROM "Shop" WHERE status = 'closed' OR "deletedAt" IS NOT NULL FOR SHARE
    )
    UPDATE "MediaAsset" AS asset SET status = 'DELETED', "deletedAt" = NOW()
    WHERE asset."ownerType" = 'SHOP' AND asset.status <> 'DELETED'
      AND (asset."ownerId" IN (SELECT id FROM inactive_shops)
        OR NOT EXISTS (SELECT 1 FROM "Shop" shop WHERE shop.id = asset."ownerId"))
  `;
}

export function findUnlinkedMedia(afterId?: string) {
  return prisma.mediaAsset.findMany({
    where: { status: "ATTACHED", ownerType: { in: ["SHOP", "CUSTOMER"] }, NOT: liveLinks, ...(afterId && { id: { gt: afterId } }) },
    select: { id: true },
    orderBy: { id: "asc" },
    take: 200,
  });
}
