import type { Request, Response } from "express";
import { listInvites } from "./invites.service.js";

export const getInvites = async (_req: Request, res: Response) => {
  const data = await listInvites();
  res.status(200).json({ success: true, data });
};
