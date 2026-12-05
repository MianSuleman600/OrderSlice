import { z } from "zod";
import { ALLOWED_FOLDERS } from "./media.config.js";

export const mediaFolderSchema = z.enum(ALLOWED_FOLDERS);

export const uploadQuerySchema = z.object({
  folder: mediaFolderSchema.default("general"),
});

export const deleteImageSchema = z.object({
  key: z
    .string()
    .min(1, "Image key is required"),
});

export type UploadQueryDTO  = z.infer<typeof uploadQuerySchema>;
export type DeleteImageDTO  = z.infer<typeof deleteImageSchema>;
