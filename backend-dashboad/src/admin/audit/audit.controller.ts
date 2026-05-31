import type { Request, Response } from "express";
import auditService from "./audit.service.js";

export const listAuditLogs = async (req: Request, res: Response) => {
  const page = req.query.page ? parseInt(req.query.page as string) : 1;
  const limit = req.query.limit ? parseInt(req.query.limit as string) : 50;
  const action = req.query.action as string | undefined;
  const userId = req.query.userId as string | undefined;

  const data = await auditService.listLogs({ page, limit, action, userId });
  res.status(200).json({ success: true, data });
};