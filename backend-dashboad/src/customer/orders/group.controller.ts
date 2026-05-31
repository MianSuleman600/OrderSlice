// src/customer/orders/group.controller.ts

import type { Request, Response } from "express";
import groupOrderService from "./group.service.js";
import { getCustomerId } from "../helpers.js";
import { completeGroupOrderSchema } from "./group.schema.js";

export async function getOrCreateGroupOrder(req: Request, res: Response) {
  const customerId = getCustomerId(req);
  const group = await groupOrderService.getOrCreateActiveGroupOrder(customerId);
  res.json({ success: true, data: group });
}

export async function getActiveGroupOrder(req: Request, res: Response) {
  const customerId = getCustomerId(req);
  const group = await groupOrderService.getActiveGroupOrder(customerId);
  res.json({ success: true, data: group });
}

export async function completeGroupOrder(req: Request, res: Response) {
  const customerId = getCustomerId(req);
  const { groupOrderId } = completeGroupOrderSchema.parse(req.body);
  const group = await groupOrderService.completeGroupOrder(groupOrderId, customerId);
  res.json({ success: true, data: group });
}
