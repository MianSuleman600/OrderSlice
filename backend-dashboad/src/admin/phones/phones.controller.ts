import type { Request, Response } from "express";
import { auditLog, requestContext } from "../../core/auth/auth.audit.js";
import phonesService from "./phones.service.js";
import {
  blockedPhoneParamsSchema,
  createBlockedPhoneSchema,
  listBlockedPhonesQuerySchema,
} from "./phones.schema.js";

export const listBlockedPhones = async (req: Request, res: Response) => {
  const query = listBlockedPhonesQuerySchema.parse(req.query);
  const data = await phonesService.listBlockedPhones(query);
  res.status(200).json({ success: true, data });
};

export const createBlockedPhone = async (req: Request, res: Response) => {
  const body = createBlockedPhoneSchema.parse(req.body);
  const data = await phonesService.createBlockedPhone(body, req.user?.id);

  auditLog("admin.phone.blocked", {
    userId: req.user?.id,
    ...requestContext(req),
    metadata: { phone: data.phone, reason: data.reason },
  });

  res.status(201).json({
    success: true,
    message: "Phone number blocked",
    data,
  });
};

export const removeBlockedPhone = async (req: Request, res: Response) => {
  const { id } = blockedPhoneParamsSchema.parse(req.params);
  const data = await phonesService.removeBlockedPhone(id);

  auditLog("admin.phone.unblocked", {
    userId: req.user?.id,
    ...requestContext(req),
    metadata: { phone: data.phone },
  });

  res.status(200).json({
    success: true,
    message: "Phone number unblocked",
    data,
  });
};
