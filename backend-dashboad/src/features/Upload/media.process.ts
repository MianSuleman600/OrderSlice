import { encode } from "blurhash";
import sharp from "sharp";
import { AppError } from "../../utils/AppError.js";
import { validateImageBuffer } from "../../utils/multer.js";
import { MEDIA_PROFILES, type MediaProfileName } from "./media.config.js";

const MAX_IMAGE_DIMENSION = 5000;

function imageTooLarge() {
  return new AppError(
    `Image dimensions must be at most ${MAX_IMAGE_DIMENSION} × ${MAX_IMAGE_DIMENSION} pixels.`,
    422,
    "IMAGE_TOO_LARGE_DIMENSIONS",
  );
}

export async function processImage(buffer: Buffer, profileName: MediaProfileName, { allowSmall = false } = {}) {
  await validateImageBuffer(buffer);
  // Read only the first frame of animated files.
  const image = sharp(buffer, { limitInputPixels: 25_000_000, failOn: "error", pages: 1 });
  const metadata = await image.metadata().catch((cause: unknown) => {
    if (cause instanceof Error && cause.message.trim() === "Input image exceeds pixel limit") {
      throw imageTooLarge();
    }
    throw Object.assign(new AppError("Could not read the image file.", 415, "UNSUPPORTED_TYPE"), { cause });
  });
  const { width, height } = metadata.autoOrient ?? metadata;
  if (!width || !height) {
    throw new AppError("Could not read image dimensions.", 415, "UNSUPPORTED_TYPE");
  }
  if (width > MAX_IMAGE_DIMENSION || height > MAX_IMAGE_DIMENSION) throw imageTooLarge();

  const profile = MEDIA_PROFILES[profileName];
  if (!allowSmall && (width < profile.minWidth || height < profile.minWidth)) {
    throw new AppError(
      `Image width and height must each be at least ${profile.minWidth} pixels.`,
      422,
      "IMAGE_TOO_SMALL",
    );
  }

  const sourceWidth = profile.fit === "cover" ? Math.min(width, height) : width;
  const targetWidths = profile.widths.filter(target => target <= sourceWidth);
  if (targetWidths.length === 0) targetWidths.push(sourceWidth);

  const oriented = image.rotate();
  const resize = (target: number) => oriented.clone().resize({
    width: target,
    height: profile.fit === "cover" ? target : undefined,
    fit: profile.fit ?? "inside",
    withoutEnlargement: true,
  });
  const variants: { width: number; height: number; ext: "webp" | "jpg"; data: Buffer }[] = [];
  let largest: (typeof variants)[number] | undefined;

  try {
    for (const target of targetWidths) {
      const { data, info } = await resize(target)
        .webp(profile.lossless ? { lossless: true } : { quality: profile.quality, effort: 4 })
        .toBuffer({ resolveWithObject: true });
      largest = { width: info.width, height: info.height, ext: "webp", data };
      variants.push(largest);
    }

    // The width list always contains at least one target.
    if (!largest) throw new Error("No image variants were generated");
    const widths = variants.map(variant => variant.width);
    const hasJpegFallback = profileName === "menu-items" || profileName === "banners";
    if (hasJpegFallback) {
      const jpeg = await resize(largest.width).flatten({ background: "#ffffff" }).jpeg({ quality: 80 }).toBuffer();
      variants.push({ ...largest, ext: "jpg", data: jpeg });
    }

    const thumbnail = await sharp(largest.data).resize({ width: 32 }).flatten({ background: "#ffffff" })
      .toColourspace("srgb").ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const blurhash = encode(new Uint8ClampedArray(thumbnail.data), thumbnail.info.width, thumbnail.info.height, 4, 3);
    const bytes = variants.reduce((sum, variant) => sum + variant.data.length, 0);

    return { variants, width: largest.width, height: largest.height, widths, hasJpegFallback, blurhash, bytes };
  } catch (cause) {
    throw Object.assign(new AppError("Could not decode the image file.", 415, "UNSUPPORTED_TYPE"), { cause });
  }
}
