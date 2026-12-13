import type { Request, Response } from "express";
import { AppError } from "../../utils/AppError.js";
import { QuotaService } from "../../services/quota.service.js";
import { ownerReportParamsSchema } from "./reports.schema.js";
import reportsService from "./reports.service.js";

export const listReports = async (req: Request, res: Response) => {
  if (!req.shopId) throw new AppError("Missing shop context", 400);
  await QuotaService.assertFeatureEnabled(req.shopId, "advancedReports");

  const data = await reportsService.listReports(req.shopId);
  res.status(200).json({ success: true, data });
};

export const downloadReport = async (req: Request, res: Response) => {
  if (!req.shopId) throw new AppError("Missing shop context", 400);
  await QuotaService.assertFeatureEnabled(req.shopId, "advancedReports");

  const parsed = ownerReportParamsSchema.safeParse(req.params);
  if (!parsed.success) throw new AppError("Invalid report type", 400);

  const csv = await reportsService.buildCsv(req.shopId, parsed.data.reportType);
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", `attachment; filename="${parsed.data.reportType}-report.csv"`);
  res.status(200).send(csv);
};
