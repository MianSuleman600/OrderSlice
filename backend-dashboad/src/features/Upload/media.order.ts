import { Prisma } from "../../../generated/prisma/client.js";
import { prisma } from "../../config/prisma.js";
import { mediaPublicUrl, mediaStorageKey } from "./media.url.js";
import { describeImage } from "./media.view.js";

export const orderImageSelect = { imageAssetId: true, imageUrl: true } as const;
type OrderImageSource = { imageAssetId?: string | null; imageUrl?: string | null };

export async function captureOrderImages(tx: Prisma.TransactionClient, sources: OrderImageSource[]) {
  const ids = [...new Set(sources.flatMap(source => source.imageAssetId ? [source.imageAssetId] : []))];
  // GC also locks the asset row. Hold these locks until the order items commit.
  const rows = ids.length ? await tx.$queryRaw<{ id: string; baseKey: string }[]>`
    SELECT id, "baseKey" FROM "MediaAsset" WHERE id IN (${Prisma.join(ids)}) ORDER BY id FOR SHARE
  ` : [];
  const keys = new Map(rows.map(row => [row.id, row.baseKey]));
  return (source?: OrderImageSource): string | null => {
    if (source?.imageAssetId) return keys.get(source.imageAssetId) ?? null;
    const url = source?.imageUrl;
    return url ? (mediaStorageKey(url) ?? url) : null;
  };
}

export async function describeOrderItems<T extends { imageKey?: string | null }>(items: T[]) {
  const keys = [...new Set(items.flatMap(item => item.imageKey ? [item.imageKey] : []))];
  if (!keys.length) return items.map(item => ({ ...item, image: describeImage() }));
  const assets = await prisma.mediaAsset.findMany({ where: { baseKey: { in: keys } } });
  const byKey = new Map(assets.map(asset => [asset.baseKey, asset]));
  return items.map(item => {
    const key = item.imageKey;
    const asset = key ? byKey.get(key) : undefined;
    const legacyUrl = key && !asset && (/^https?:\/\//i.test(key) || key.startsWith("/")
      ? key
      : /\.(webp|jpe?g|png|gif|avif)$/i.test(key) ? mediaPublicUrl(key, true) : null);
    // Released assets remain available for historical orders.
    return { ...item, image: describeImage(legacyUrl || null, asset, true) };
  });
}
