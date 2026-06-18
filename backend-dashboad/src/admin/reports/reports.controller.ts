import type { Request, Response } from "express";
import { reportTypeSchema } from "./reports.schema.js";
import reportsService from "./reports.service.js";

export const listReports = async (req: Request, res: Response) => {
  const shopId = req.query.shopId as string | undefined;
  const data = await reportsService.listReports(shopId);
  res.status(200).json({ success: true, data });
};

export const getReconciliation = async (req: Request, res: Response) => {
  const shopId = req.query.shopId as string | undefined;
  const data = await reportsService.getReconciliation(shopId);
  res.status(200).json({ success: true, data });
};

export const downloadReport = async (req: Request, res: Response) => {
  const { reportType } = reportTypeSchema.parse(req.params);
  const shopId = req.query.shopId as string | undefined;

  const csv = await reportsService.buildCsv(reportType, shopId);
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", `attachment; filename="${reportType}-report.csv"`);
  res.status(200).send(csv);
};
