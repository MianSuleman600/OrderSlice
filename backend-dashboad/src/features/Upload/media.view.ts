import type { MediaAsset } from "../../../generated/prisma/client.js";
import { mediaSrcSet, mediaUrl } from "./media.url.js";

export function describeImage(url?: string | null, asset?: MediaAsset | null, includeReleased = false) {
  if (!asset || (asset.status === "DELETED" && !includeReleased)) {
    return { src: url || null, srcSet: null, width: null, height: null, blurhash: null, fallback: null };
  }
  return {
    assetId: asset.id,
    src: mediaUrl(asset.baseKey, asset.widths.find(width => width >= 640) ?? asset.width),
    srcSet: mediaSrcSet(asset),
    width: asset.width,
    height: asset.height,
    blurhash: asset.blurhash,
    fallback: asset.hasJpegFallback ? mediaUrl(asset.baseKey, asset.width, "jpg") : null,
  };
}

export function withImage<T extends { imageUrl?: string | null; imageAsset?: MediaAsset | null }>(record: T) {
  const { imageAsset, ...fields } = record;
  return { ...fields, image: describeImage(record.imageUrl, imageAsset) };
}

export function withBranding<T extends {
  logoUrl?: string | null;
  bannerUrl?: string | null;
  logoAsset?: MediaAsset | null;
  bannerAsset?: MediaAsset | null;
}>(profile: T) {
  const { logoAsset, bannerAsset, ...fields } = profile;
  return {
    ...fields,
    logo: describeImage(profile.logoUrl, logoAsset),
    banner: describeImage(profile.bannerUrl, bannerAsset),
  };
}
