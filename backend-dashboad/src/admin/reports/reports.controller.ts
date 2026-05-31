import type { Request, Response } from "express";
import { reportTypeSchema } from "./reports.schema.js";
import reportsService from "./reports.service.js";

export const listReports = async (_req: Request, res: Response) => {
  const data = await reportsService.listReports();
  res.status(200).json({ success: true, data });
};

export const downloadReport = async (req: Request, res: Response) => {
  const { reportType } = reportTypeSchema.parse(req.params);

  const csv = await reportsService.buildCsv(reportType);
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", `attachment; filename="${reportType}-report.csv"`);
  res.status(200).send(csv);
};
