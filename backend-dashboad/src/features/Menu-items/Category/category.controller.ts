// backend/src/features/Menu-items/Category/category.controller.ts

import type { Request, Response } from "express";
import * as CategoryService from "./category.service.js";
import { AppError } from "../../../utils/AppError.js";
import {
  categoryIdParamSchema,
  createCategorySchema,
  updateCategorySchema,
} from "./category.schema.js";

// ── Create ─────────────────────────────────────────────────────────────────────
export const createCategory = async (req: Request, res: Response) => {
  if (!req.shopId) throw new AppError("Missing shop context", 400);

  // ─── ROOT CAUSE BUG #3 ────────────────────────────────────────────────────
  // Was: `const data: CreateCategoryDTO = req.body`
  //
  // This is a TypeScript TYPE CAST ONLY — it tells TypeScript "trust me, this
  // is the right shape" but Zod NEVER RUNS. That means:
  //   • No validation occurs
  //   • No .transform() runs (the "" → null conversion never happens)
  //   • imageUrl arrives at Prisma as raw req.body.imageUrl (could be anything)
  //
  // But more critically — if the frontend Zod schema (Bug #1) was blocking
  // form submission, the body never even reached here with a URL in it.
  //
  // Fix: actually call .parse() so Zod validates AND transforms the body.
  // ─────────────────────────────────────────────────────────────────────────
  const data = createCategorySchema.parse(req.body);

  const result = await CategoryService.createCategory(req.shopId, data);

  return res.status(201).json({
    success: true,
    message: "Category created successfully",
    data: result,
  });
};

// ── Update ─────────────────────────────────────────────────────────────────────
export const updateCategory = async (req: Request, res: Response) => {
  if (!req.shopId) throw new AppError("Missing shop context", 400);

  const { categoryId } = categoryIdParamSchema.parse(req.params);

  // Same fix — actually parse req.body through Zod
  const data = updateCategorySchema.parse(req.body);

  await CategoryService.updateCategory(req.shopId, categoryId, data);

  // ─── BONUS FIX ────────────────────────────────────────────────────────────
  // Was: returning no data → React Query had to wait for a background refetch
  // to see the new imageUrl in the UI (caused stale display after save).
  // Fix: return the full updated record so cache updates immediately.
  // ─────────────────────────────────────────────────────────────────────────
  const updated = await CategoryService.getCategory(req.shopId, categoryId);

  return res.status(200).json({
    success: true,
    message: "Category updated successfully",
    data: updated,
  });
};

// ── Delete ─────────────────────────────────────────────────────────────────────
export const deleteCategory = async (req: Request, res: Response) => {
  if (!req.shopId) throw new AppError("Missing shop context", 400);

  const { categoryId } = categoryIdParamSchema.parse(req.params);
  await CategoryService.deleteCategory(req.shopId, categoryId);

  return res.status(200).json({
    success: true,
    message: "Category deleted successfully",
  });
};

// ── Get all (cursor-paginated) ─────────────────────────────────────────────────
export const getCategories = async (req: Request, res: Response) => {
  if (!req.shopId) throw new AppError("Missing shop context", 400);

  const { cursor, limit } = req.query as { cursor?: string; limit?: string };

  const categories = await CategoryService.getCategories(
    req.shopId,
    cursor,
    Number(limit) || 10,
  );

  return res.status(200).json({ success: true, data: categories });
};

// ── Get single ─────────────────────────────────────────────────────────────────
export const getCategory = async (req: Request, res: Response) => {
  if (!req.shopId) throw new AppError("Missing shop context", 400);

  const { categoryId } = categoryIdParamSchema.parse(req.params);
  const category = await CategoryService.getCategory(req.shopId, categoryId);

  return res.status(200).json({ success: true, data: category });
};