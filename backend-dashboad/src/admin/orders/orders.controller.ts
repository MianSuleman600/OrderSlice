import type { Request, Response } from "express";
import { adminOrdersQuerySchema } from "./orders.schema.js";
import ordersService from "./orders.service.js";

export const listOrders = async (req: Request, res: Response) => {
  const query = adminOrdersQuerySchema.parse(req.query);
  const data = await ordersService.listOrders(query);
  res.status(200).json({ success: true, data });
};
