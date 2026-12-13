import type { Request, Response } from "express";
import { updateAdminSettingsSchema } from "./settings.schema.js";
import settingsService from "./settings.service.js";
import { auditLog, requestContext } from "../../core/auth/auth.audit.js";

export const getSettings = async (_req: Request, res: Response) => {
  const data = await settingsService.getSettings();
  res.status(200).json({ success: true, data });
};

export const updateSettings = async (req: Request, res: Response) => {
  const parsed = updateAdminSettingsSchema.parse(req.body);
  const data = await settingsService.updateSettings(parsed, req.user!.id);
  auditLog("admin.settings.updated", { ...requestContext(req), userId: req.user!.id, metadata: parsed });
  res.status(200).json({ success: true, message: "Settings updated", data });
};
