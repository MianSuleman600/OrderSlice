import type { Request, Response } from "express";
import { AppError } from "../../utils/AppError.js";
import modifierGroupsService from "./modifier-groups.service.js";
import {
  createModifierGroupSchema,
  updateModifierGroupSchema,
  createModifierOptionSchema,
  updateModifierOptionSchema,
} from "./modifier-groups.schema.js";

function shopId(req: Request): string {
  if (!req.shopId) throw new AppError("Missing shop context", 400);
  return req.shopId;
}

export const listGroups = async (req: Request<{ menuItemId: string }>, res: Response) => {
  const data = await modifierGroupsService.listGroups(shopId(req), req.params.menuItemId);
  res.json({ success: true, data });
};

export const createGroup = async (req: Request<{ menuItemId: string }>, res: Response) => {
  const body = createModifierGroupSchema.parse(req.body);
  const data = await modifierGroupsService.createGroup(shopId(req), req.params.menuItemId, body);
  res.status(201).json({ success: true, data });
};

export const updateGroup = async (req: Request<{ menuItemId: string; groupId: string }>, res: Response) => {
  const body = updateModifierGroupSchema.parse(req.body);
  const data = await modifierGroupsService.updateGroup(shopId(req), req.params.menuItemId, req.params.groupId, body);
  res.json({ success: true, data });
};

export const deleteGroup = async (req: Request<{ menuItemId: string; groupId: string }>, res: Response) => {
  await modifierGroupsService.deleteGroup(shopId(req), req.params.menuItemId, req.params.groupId);
  res.status(204).send();
};

export const addOption = async (req: Request<{ menuItemId: string; groupId: string }>, res: Response) => {
  const body = createModifierOptionSchema.parse(req.body);
  const data = await modifierGroupsService.addOption(shopId(req), req.params.menuItemId, req.params.groupId, body);
  res.status(201).json({ success: true, data });
};

export const updateOption = async (
  req: Request<{ menuItemId: string; groupId: string; optionId: string }>,
  res: Response,
) => {
  const body = updateModifierOptionSchema.parse(req.body);
  const data = await modifierGroupsService.updateOption(
    shopId(req), req.params.menuItemId, req.params.groupId, req.params.optionId, body,
  );
  res.json({ success: true, data });
};

export const deleteOption = async (
  req: Request<{ menuItemId: string; groupId: string; optionId: string }>,
  res: Response,
) => {
  await modifierGroupsService.deleteOption(
    shopId(req), req.params.menuItemId, req.params.groupId, req.params.optionId,
  );
  res.status(204).send();
};
