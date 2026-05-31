import type { Request, Response } from "express";
import overviewService from "./overview.service.js";

export const getOverview = async (_req: Request, res: Response) => {
  const data = await overviewService.getOverview();
  res.status(200).json({ success: true, data });
};

export const getIncomeChart = async (_req: Request, res: Response) => {
  const data = await overviewService.getIncomeChart();
  res.status(200).json({ success: true, data });
};
