// src/features/Menu-items/MenuItem/menuItem.controller.ts

import type { Request, Response } from "express";
import * as MenuItemService from "./items.service.js";
import { AppError } from "../../../utils/AppError.js";
import {
  menuItemCreateSchema,
  menuItemUpdateSchema,
  menuItemQuerySchema,
  addVariantSchema,
  updateVariantSchema,
} from "./items.schema.js";

export const createMenuItem = async (req: Request, res: Response) => {
  if (!req.shopId) throw new AppError("Missing shop context", 400);

  const parsed = menuItemCreateSchema.safeParse(req.body);
  if (!parsed.success) {
    throw new AppError(parsed.error.issues[0]?.message ?? "Invalid request body", 400);
  }

  const result = await MenuItemService.createMenuItem(req.shopId, parsed.data);

  return res.status(201).json({
    success: true,
    message: "Menu item created successfully",
    data: result,
  });
};

export const getMenuItems = async (req: Request, res: Response) => {
  if (!req.shopId) throw new AppError("Missing shop context", 400);

  const parsed = menuItemQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    throw new AppError(parsed.error.issues[0]?.message ?? "Invalid query params", 400);
  }

  const result = await MenuItemService.getMenuItems(req.shopId, parsed.data);

  return res.status(200).json({
    success: true,
    message: "Menu items fetched successfully",
    data: result,
  });
};

export const getMenuItemById = async (
  req: Request<{ menuItemId: string }>,
  res: Response
) => {
  if (!req.shopId) throw new AppError("Missing shop context", 400);

  const result = await MenuItemService.getMenuItemById(req.shopId, req.params.menuItemId);

  return res.status(200).json({
    success: true,
    message: "Menu item fetched successfully",
    data: result,
  });
};

export const updateMenuItem = async (
  req: Request<{ menuItemId: string }>,
  res: Response
) => {
  if (!req.shopId) throw new AppError("Missing shop context", 400);

  const parsed = menuItemUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    throw new AppError(parsed.error.issues[0]?.message ?? "Invalid request body", 400);
  }

  const result = await MenuItemService.updateMenuItem(
    req.shopId,
    req.params.menuItemId,
    parsed.data
  );

  return res.status(200).json({
    success: true,
    message: "Menu item updated successfully",
    data: result,
  });
};

export const deleteMenuItem = async (
  req: Request<{ menuItemId: string }>,
  res: Response
) => {
  if (!req.shopId) throw new AppError("Missing shop context", 400);

  await MenuItemService.deleteMenuItem(req.shopId, req.params.menuItemId);

  return res.status(204).send();
};

export const getDeletedMenuItems = async (req: Request, res: Response) => {
  if (!req.shopId) throw new AppError("Missing shop context", 400);
  const result = await MenuItemService.getDeletedMenuItems(req.shopId);
  return res.status(200).json({ success: true, data: result });
};

export const restoreMenuItem = async (
  req: Request<{ menuItemId: string }>,
  res: Response,
) => {
  if (!req.shopId) throw new AppError("Missing shop context", 400);
  const result = await MenuItemService.restoreMenuItem(req.shopId, req.params.menuItemId);
  return res.status(200).json({ success: true, message: "Menu item restored", data: result });
};

export const addVariant = async (
  req: Request<{ menuItemId: string }>,
  res: Response
) => {
  if (!req.shopId) throw new AppError("Missing shop context", 400);

  const parsed = addVariantSchema.safeParse(req.body);
  if (!parsed.success) {
    throw new AppError(parsed.error.issues[0]?.message ?? "Invalid request body", 400);
  }

  const result = await MenuItemService.addVariant(
    req.shopId,
    req.params.menuItemId,
    parsed.data
  );

  return res.status(201).json({
    success: true,
    message: "Variant added successfully",
    data: result,
  });
};

export const updateVariant = async (
  req: Request<{ menuItemId: string; variantId: string }>,
  res: Response
) => {
  if (!req.shopId) throw new AppError("Missing shop context", 400);

  const parsed = updateVariantSchema.safeParse(req.body);
  if (!parsed.success) {
    throw new AppError(parsed.error.issues[0]?.message ?? "Invalid request body", 400);
  }

  const result = await MenuItemService.updateVariant(
    req.shopId,
    req.params.menuItemId,
    req.params.variantId,
    parsed.data
  );

  return res.status(200).json({
    success: true,
    message: "Variant updated successfully",
    data: result,
  });
};

export const deleteVariant = async (
  req: Request<{ menuItemId: string; variantId: string }>,
  res: Response
) => {
  if (!req.shopId) throw new AppError("Missing shop context", 400);

  await MenuItemService.deleteVariant(
    req.shopId,
    req.params.menuItemId,
    req.params.variantId
  );

  return res.status(204).send();
};
