// src/features/inventory/inventory.controller.ts
import type { Request, Response } from "express";
import InventoryService from "./inventory.service.js";
import { AppError } from "../../utils/AppError.js";
import {
  createItemSchema,
  createModifierSchema,
  createMovementBodySchema,
  getItemsQuerySchema,
  getMenuAvailabilityQuerySchema,
  getModifiersQuerySchema,
  getMovementsQuerySchema,
  getRecipesQuerySchema,
  orderInventoryDeductionSchema,
  syncRecipesSchema,
  updateItemSchema,
  upsertRecipeSchema,
} from "./inventory.schema.js";

// ─── Items ────────────────────────────────────────────────────────────────────

export const createItem = async (req: Request, res: Response) => {
  if (!req.shopId) throw new AppError("Missing shop context", 400);

  /**
   * SECURITY: spread req.body FIRST, then override shopId with the trusted
   * middleware value. This prevents a malicious body from injecting a different
   * shopId and writing inventory to another tenant's account.
   */
  const parsed = createItemSchema.parse({ ...req.body, shopId: req.shopId });
  const item   = await InventoryService.createItem(parsed);

  res.status(201).json({ success: true, data: item, message: "Inventory item created" });
};

export const updateItem = async (req: Request<{ itemId: string }>, res: Response) => {
  if (!req.shopId) throw new AppError("Missing shop context", 400);

  const parsed  = updateItemSchema.parse(req.body);
  const updated = await InventoryService.updateItem(req.shopId, req.params.itemId, parsed);

  res.status(200).json({ success: true, data: updated, message: "Inventory item updated" });
};

export const getItemById = async (req: Request<{ itemId: string }>, res: Response) => {
  if (!req.shopId) throw new AppError("Missing shop context", 400);

  const item = await InventoryService.getItemById(req.shopId, req.params.itemId);
  res.status(200).json({ success: true, data: item });
};

export const getItems = async (req: Request, res: Response) => {
  if (!req.shopId) throw new AppError("Missing shop context", 400);

  const query  = getItemsQuerySchema.parse(req.query);
  const result = await InventoryService.getItemsByShop(req.shopId, query);
  res.status(200).json({ success: true, data: result });
};

export const getStats = async (req: Request, res: Response) => {
  if (!req.shopId) throw new AppError("Missing shop context", 400);

  const stats = await InventoryService.getStats(req.shopId);
  res.status(200).json({ success: true, data: stats });
};

export const getForecast = async (req: Request, res: Response) => {
  if (!req.shopId) throw new AppError("Missing shop context", 400);

  const windowDays = parseInt(req.query.windowDays as string) || 30;
  const forecast = await InventoryService.getForecast(req.shopId, windowDays);
  res.status(200).json({ success: true, data: forecast });
};

// ─── Movements ────────────────────────────────────────────────────────────────

export const createMovement = async (
  req: Request<{ itemId: string }>,
  res: Response,
) => {
  if (!req.shopId)   throw new AppError("Missing shop context", 400);
  if (!req.user?.id) throw new AppError("Missing authenticated user", 401);

  const parsed  = createMovementBodySchema.parse(req.body);
  const updated = await InventoryService.createMovement({
    ...parsed,
    shopId:      req.shopId,
    itemId:      req.params.itemId,
    createdById: req.user.id,
  });

  res.status(200).json({ success: true, data: updated, message: "Inventory adjusted" });
};

export const getMovements = async (req: Request, res: Response) => {
  if (!req.shopId) throw new AppError("Missing shop context", 400);

  const query     = getMovementsQuerySchema.parse(req.query);
  const movements = await InventoryService.getMovementsByShop(req.shopId, query);
  res.status(200).json({ success: true, data: movements });
};

// ─── Recipes ─────────────────────────────────────────────────────────────────

export const getRecipes = async (req: Request, res: Response) => {
  if (!req.shopId) throw new AppError("Missing shop context", 400);

  const query   = getRecipesQuerySchema.parse(req.query);
  const recipes = await InventoryService.getRecipes(req.shopId, query);
  res.status(200).json({ success: true, data: recipes });
};

export const upsertRecipe = async (req: Request, res: Response) => {
  if (!req.shopId) throw new AppError("Missing shop context", 400);

  const parsed = upsertRecipeSchema.parse(req.body);
  const recipe = await InventoryService.upsertRecipe(req.shopId, parsed);
  res.status(200).json({ success: true, data: recipe, message: "Recipe saved" });
};

export const syncRecipes = async (req: Request, res: Response) => {
  if (!req.shopId) throw new AppError("Missing shop context", 400);

  const parsed  = syncRecipesSchema.parse(req.body);
  const recipes = await InventoryService.syncRecipes(req.shopId, parsed);
  res.status(200).json({ success: true, data: recipes, message: "Recipes synced" });
};

// ─── Modifiers ────────────────────────────────────────────────────────────────

export const getModifiers = async (req: Request, res: Response) => {
  if (!req.shopId) throw new AppError("Missing shop context", 400);

  const query     = getModifiersQuerySchema.parse(req.query);
  const modifiers = await InventoryService.getModifiers(req.shopId, query);
  res.status(200).json({ success: true, data: modifiers });
};

export const createModifier = async (req: Request, res: Response) => {
  if (!req.shopId) throw new AppError("Missing shop context", 400);

  const parsed   = createModifierSchema.parse(req.body);
  const modifier = await InventoryService.createModifier(req.shopId, parsed);
  res.status(201).json({ success: true, data: modifier, message: "Modifier created" });
};

// ─── Menu Availability ────────────────────────────────────────────────────────

export const getMenuAvailability = async (req: Request, res: Response) => {
  if (!req.shopId) throw new AppError("Missing shop context", 400);

  const query        = getMenuAvailabilityQuerySchema.parse(req.query);
  const availability = await InventoryService.getMenuAvailability(req.shopId, query);
  res.status(200).json({ success: true, data: availability });
};

// ─── Manual deduction (operator-initiated from dashboard) ────────────────────

export const deductOrderInventory = async (req: Request, res: Response) => {
  if (!req.shopId)   throw new AppError("Missing shop context", 400);
  if (!req.user?.id) throw new AppError("Missing authenticated user", 401);

  const parsed = orderInventoryDeductionSchema.parse(req.body);
  const result = await InventoryService.deductOrderInventory(
    req.shopId,
    req.user.id,
    parsed,
  );
  res.status(200).json({ success: true, data: result });
};