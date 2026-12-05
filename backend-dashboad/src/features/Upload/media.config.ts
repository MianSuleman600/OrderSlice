export const ALLOWED_FOLDERS = [
  "menu-items", "categories", "shop-branding", "banners", "deals", "general",
] as const;

export type MediaFolder = (typeof ALLOWED_FOLDERS)[number];

export type MediaProfileName = MediaFolder | "avatar";

export const MEDIA_PROFILES: Record<MediaProfileName, {
  widths: number[];
  quality: number;
  lossless?: boolean;
  minWidth: number;
  fit?: "cover";
}> = {
  "menu-items": { widths: [320, 640, 1280], quality: 78, minWidth: 400 },
  categories: { widths: [160, 320, 640], quality: 78, minWidth: 200 },
  "shop-branding": { widths: [128, 256, 512], quality: 90, lossless: true, minWidth: 128 },
  banners: { widths: [640, 1280, 1920], quality: 88, minWidth: 800 },
  deals: { widths: [320, 640, 1280], quality: 78, minWidth: 400 },
  general: { widths: [320, 640, 1280], quality: 78, minWidth: 200 },
  avatar: { widths: [96, 256], quality: 80, minWidth: 1, fit: "cover" },
};

export const IMMUTABLE_CACHE = "31536000"; // One year. Uploads use a new key every time.
