export const IMAGE_CONSTRAINTS = {
  maxSize: 5 * 1024 * 1024,
  acceptedFormats: ["image/jpeg", "image/png", "image/webp", "image/gif"],
  acceptedMimeTypes: "image/jpeg,image/png,image/webp,image/gif",
} as const;

export type ImageValidationResult =
  | { valid: true }
  | { valid: false; error: string };

export function validateImageFile(file: File): ImageValidationResult {
  if (!file) {
    return { valid: false, error: "No file selected" };
  }

  if (file.size > IMAGE_CONSTRAINTS.maxSize) {
    const mb = IMAGE_CONSTRAINTS.maxSize / (1024 * 1024);
    return {
      valid: false,
      error: `File size exceeds ${mb}MB limit. Selected file is ${(file.size / (1024 * 1024)).toFixed(1)}MB.`,
    };
  }

  if (!(IMAGE_CONSTRAINTS.acceptedFormats as readonly string[]).includes(file.type)) {
    return {
      valid: false,
      error: `Invalid file type "${file.type}". Accepted: JPEG, PNG, WebP, GIF.`,
    };
  }

  return { valid: true };
}

export function validateImageDimensions(
  width: number,
  height: number,
  options?: { minWidth?: number; minHeight?: number; maxWidth?: number; maxHeight?: number },
): ImageValidationResult {
  const { minWidth, minHeight, maxWidth, maxHeight } = options ?? {};

  if (minWidth && width < minWidth) {
    return { valid: false, error: `Image too narrow. Minimum width: ${minWidth}px (current: ${width}px).` };
  }
  if (minHeight && height < minHeight) {
    return { valid: false, error: `Image too short. Minimum height: ${minHeight}px (current: ${height}px).` };
  }
  if (maxWidth && width > maxWidth) {
    return { valid: false, error: `Image too wide. Maximum width: ${maxWidth}px (current: ${width}px).` };
  }
  if (maxHeight && height > maxHeight) {
    return { valid: false, error: `Image too tall. Maximum height: ${maxHeight}px (current: ${height}px).` };
  }

  return { valid: true };
}

export async function validateImageFileWithDimensions(
  file: File,
  options?: { minWidth?: number; minHeight?: number },
): Promise<ImageValidationResult> {
  const basicCheck = validateImageFile(file);
  if (!basicCheck.valid) return basicCheck;

  try {
    const img = await createImageBitmap(file);
    const dimCheck = validateImageDimensions(img.width, img.height, options);
    img.close();
    return dimCheck;
  } catch {
    return { valid: false, error: "Could not read image dimensions. File may be corrupted." };
  }
}
