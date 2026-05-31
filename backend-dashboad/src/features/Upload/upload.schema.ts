import { z } from "zod";

export const uploadQuerySchema = z.object({
  folder: z
    .enum(["categories", "menu-items", "banners", "general", "shop-branding"])
    .default("general"),
});

export const deleteImageSchema = z.object({
  key: z
    .string()
    .min(1, "Image key is required"),
});

export type UploadQueryDTO  = z.infer<typeof uploadQuerySchema>;
export type DeleteImageDTO  = z.infer<typeof deleteImageSchema>;
