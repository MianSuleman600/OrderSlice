import { env } from "../../config/env.js";

export const MEDIA_BUCKET = "shop-images";

type MediaExtension = "webp" | "jpg";

export function mediaObjectKey(baseKey: string, width: number, ext: MediaExtension = "webp"): string {
  return `${baseKey}/${width}.${ext}`;
}

function supabaseMediaBaseUrl(): string {
  return `${env.supabase.url.replace(/\/+$/, "")}/storage/v1/object/public/${MEDIA_BUCKET}`;
}

export function mediaPublicBaseUrl(): string {
  return env.media.publicBaseUrl ?? supabaseMediaBaseUrl();
}

export function mediaPublicUrl(key: string, encoded = false): string {
  const baseUrl = mediaPublicBaseUrl();
  const path = encoded ? key : key.split("/").map(encodeURIComponent).join("/");
  return baseUrl.replace(/\/+$/, "") + "/" + path;
}

export function mediaUrl(baseKey: string, width: number, ext: MediaExtension = "webp"): string {
  return mediaPublicUrl(mediaObjectKey(baseKey, width, ext));
}

export function mediaStorageKey(url: string): string | undefined {
  if (!URL.canParse(url)) return;
  const publicUrl = new URL(url);
  for (const baseUrl of [env.media.publicBaseUrl, supabaseMediaBaseUrl()]) {
    if (!baseUrl) continue;
    const base = new URL(baseUrl);
    const path = base.pathname.replace(/\/+$/, "") + "/";
    if (publicUrl.origin === base.origin && publicUrl.pathname.startsWith(path)) {
      return publicUrl.pathname.slice(path.length);
    }
  }
}

export function mediaSrcSet(asset: { baseKey: string; widths: number[] }): string {
  return asset.widths.map(width => `${mediaUrl(asset.baseKey, width)} ${width}w`).join(", ");
}
