import type { Request, Response } from "express";
import { AppError } from "../../utils/AppError.js";
import { updateAdminProfileSchema } from "./profile.schema.js";
import profileService from "./profile.service.js";

export const getProfile = async (req: Request, res: Response) => {
  if (!req.user?.id) throw new AppError("Missing authenticated user", 401);
  const data = await profileService.getProfile(req.user.id);
  res.status(200).json({ success: true, data });
};

export const updateProfile = async (req: Request, res: Response) => {
  if (!req.user?.id) throw new AppError("Missing authenticated user", 401);

  const parsed = updateAdminProfileSchema.parse(req.body);
  const data = await profileService.updateProfile(req.user.id, parsed);
  res.status(200).json({ success: true, message: "Profile updated", data });
};

export const uploadProfileImage = (kind: "avatar" | "cover") => async (req: Request, res: Response) => {
  if (!req.user?.id) throw new AppError("Missing authenticated user", 401);
  if (!req.file) throw new AppError("No file uploaded. Send a file under the key 'file'.", 400);

  const data = await profileService.uploadProfileImage(req.user.id, kind, req.file.buffer);
  res.status(200).json({ success: true, data });
};
