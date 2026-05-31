import type { Request, Response } from "express";
import { AppError } from "../../utils/AppError.js";
import transactionsService from "./transactions.service.js";

export const getTransactionsHub = async (req: Request, res: Response) => {
  if (!req.shopId) throw new AppError("Missing shop context", 400);

  const data = await transactionsService.getTransactionsHub(req.shopId);
  res.status(200).json({ success: true, data });
};
