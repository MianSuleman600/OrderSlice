import type { Request } from "express";
import { AppError } from "../utils/AppError.js";

export function getCustomerId(req: Request): string {
  const customerId = req.user?.customerId;
  if (!customerId) throw new AppError("Customer record not found", 403);
  return customerId;
}
