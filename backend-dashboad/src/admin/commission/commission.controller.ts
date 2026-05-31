import type { Request, Response } from "express";
import { updateCommissionSchema } from "./commission.schema.js";
import commissionService from "./commission.service.js";

export const getCommission = async (_req: Request, res: Response) => {
  const data = await commissionService.getCommission();
  res.status(200).json({ success: true, data });
};

export const updateCommission = async (req: Request, res: Response) => {
  const parsed = updateCommissionSchema.parse(req.body);
  const data = await commissionService.updateCommission(parsed);
  res.status(200).json({ success: true, message: "Commission updated", data });
};
