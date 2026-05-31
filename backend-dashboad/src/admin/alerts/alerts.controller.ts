import type { Request, Response } from "express";
import { adminAlertParamsSchema, adminAlertsQuerySchema } from "./alerts.schema.js";
import alertsService from "./alerts.service.js";

type AuthenticatedRequest = Request & {
  user?: {
    id?: string;
  };
};

export const listAlerts = async (req: Request, res: Response) => {
  const query = adminAlertsQuerySchema.parse(req.query);
  const data = await alertsService.listAlerts(query);
  res.status(200).json({ success: true, data });
};

export const acknowledgeAlert = async (req: AuthenticatedRequest, res: Response) => {
  const { alertId } = adminAlertParamsSchema.parse(req.params);
  const data = await alertsService.acknowledgeAlert(alertId, req.user?.id);
  res.status(200).json({ success: true, data });
};

export const resolveAlert = async (req: AuthenticatedRequest, res: Response) => {
  const { alertId } = adminAlertParamsSchema.parse(req.params);
  const data = await alertsService.resolveAlert(alertId, req.user?.id);
  res.status(200).json({ success: true, data });
};
