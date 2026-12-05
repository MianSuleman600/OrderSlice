import { pathToFileURL } from "node:url";
import type { MediaAsset, Prisma } from "../../generated/prisma/client.js";
import { prisma } from "../config/prisma.js";
import { logger } from "../lib/logger.js";
import { supabaseAdmin } from "../config/supabaseClient.js";
import { MEDIA_BUCKET, mediaObjectKey } from "../features/Upload/media.url.js";
import { findUnlinkedMedia, lockMediaAsset, reconcileMediaReleases, scheduleRelease } from "../features/Upload/media.lifecycle.js";

const BATCH_SIZE = 200;
const DAY = 24 * 60 * 60 * 1000;

async function removeMediaVariants(asset: Pick<MediaAsset, "baseKey" | "widths" | "width" | "hasJpegFallback">) {
  const paths = asset.widths.map(width => mediaObjectKey(asset.baseKey, width));
  if (asset.hasJpegFallback) paths.push(mediaObjectKey(asset.baseKey, asset.width, "jpg"));
  if (!paths.length) return;
  const { error } = await supabaseAdmin.storage.from(MEDIA_BUCKET).remove(paths);
  if (error) throw error;
}

async function collectAsset(candidate: MediaAsset, cutoff: Date | undefined) {
  return prisma.$transaction(async tx => {
    await lockMediaAsset(tx, candidate.id);
    const asset = await tx.mediaAsset.findUnique({ where: { id: candidate.id } });
    if (!asset || asset.status !== candidate.status) return "skipped";
    const age = asset.status === "PENDING" ? asset.createdAt : asset.deletedAt;
    if (!age || (cutoff && age >= cutoff)) return "skipped";
    const order = await tx.orderItem.findFirst({ where: { imageKey: asset.baseKey }, select: { id: true } });
    if (order) return "retainedForOrders";

    // Keep the asset locked through Storage so attachment and restore cannot race deletion.
    // Missing objects are safe to remove again if a prior run stopped mid-batch.
    await removeMediaVariants(asset);
    if (asset.status === "PENDING") {
      await tx.mediaAsset.update({ where: { id: asset.id }, data: { status: "DELETED", deletedAt: new Date() } });
      return "expiredPending";
    }
    await tx.mediaAsset.delete({ where: { id: asset.id } });
    return "purged";
  }, { timeout: 30_000 });
}

export async function runMediaGc({ forceAge = false } = {}) {
  const now = Date.now();
  const counts = { expiredPending: 0, purged: 0, retainedForOrders: 0, skipped: 0, failed: 0 };
  await reconcileMediaReleases();
  let releaseCursor: string | undefined;
  for (;;) {
    const assets = await findUnlinkedMedia(releaseCursor);
    for (const asset of assets) await scheduleRelease(asset.id);
    if (assets.length < BATCH_SIZE) break;
    releaseCursor = assets.at(-1)?.id;
  }

  // Scan released assets first so pending uploads expired in this run keep their tombstones.
  for (const status of ["DELETED", "PENDING"] as const) {
    // The manual switch shortens the released asset grace period. Active uploads still get 24 hours.
    const cutoff = forceAge && status === "DELETED" ? undefined : new Date(now - (status === "PENDING" ? DAY : 30 * DAY));
    const where: Prisma.MediaAssetWhereInput = status === "PENDING"
      ? { status, ...(cutoff && { createdAt: { lt: cutoff } }) }
      : { status, deletedAt: cutoff ? { lt: cutoff } : { not: null } };
    let afterId: string | undefined;
    for (;;) {
      const batch = await prisma.mediaAsset.findMany({
        where: { ...where, ...(afterId && { id: { gt: afterId } }) },
        orderBy: { id: "asc" },
        take: BATCH_SIZE,
      });
      for (const asset of batch) {
        try {
          counts[await collectAsset(asset, cutoff)]++;
        } catch (err) {
          counts.failed++;
          logger.error({ err, assetId: asset.id }, "Media GC could not collect asset");
        }
      }
      if (batch.length < BATCH_SIZE) break;
      afterId = batch.at(-1)?.id;
    }
  }
  logger.info({ ...counts, forceAge }, "Media GC finished");
  if (counts.failed) throw new Error("Media GC did not collect every eligible asset");
  return counts;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  if (args.some(arg => arg !== "--force-age")) {
    console.error("Usage: npm run media:gc -- [--force-age]");
    process.exitCode = 1;
  } else {
    try {
      await runMediaGc({ forceAge: args.includes("--force-age") });
    } catch (err) {
      logger.error({ err }, "Media GC failed");
      process.exitCode = 1;
    } finally {
      await prisma.$disconnect();
    }
  }
}
