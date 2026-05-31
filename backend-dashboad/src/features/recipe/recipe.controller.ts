// src/features/recipes/recipe.controller.ts

import type { Request, Response } from "express";
import * as RecipeService from "./recipe.service.js";
import { AppError } from "../../utils/AppError.js";
import { recipeSchema, recipeUpdateSchema } from "./recipe.schema.js";

export const upsertRecipe = async (req: Request, res: Response) => {
  if (!req.shopId) throw new AppError("Missing shop context", 400);

  const parsed = recipeSchema.safeParse(req.body);
  if (!parsed.success) {
    throw new AppError(parsed.error.issues[0]?.message ?? "Invalid request body", 400);
  }

  const { recipe, created } = await RecipeService.upsertRecipe(req.shopId, parsed.data);

  return res.status(created ? 201 : 200).json({
    success: true,
    message: created ? "Recipe created successfully" : "Recipe updated successfully",
    data: recipe,
  });
};

export const updateRecipe = async (
  req: Request<{ recipeId: string }>,
  res: Response
) => {
  if (!req.shopId) throw new AppError("Missing shop context", 400);

  const parsed = recipeUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    throw new AppError(parsed.error.issues[0]?.message ?? "Invalid request body", 400);
  }

  const result = await RecipeService.updateRecipe(
    req.shopId,
    req.params.recipeId,
    parsed.data
  );

  return res.status(200).json({
    success: true,
    message: "Recipe updated successfully",
    data: result,
  });
};

export const getRecipeById = async (
  req: Request<{ recipeId: string }>,
  res: Response
) => {
  if (!req.shopId) throw new AppError("Missing shop context", 400);

  const result = await RecipeService.getRecipeById(req.shopId, req.params.recipeId);

  return res.status(200).json({
    success: true,
    message: "Recipe fetched successfully",
    data: result,
  });
};

export const getRecipes = async (req: Request, res: Response) => {
  if (!req.shopId) throw new AppError("Missing shop context", 400);

  const result = await RecipeService.getRecipes(req.shopId);

  return res.status(200).json({
    success: true,
    message: "Recipes fetched successfully",
    data: result,
  });
};

export const deleteRecipe = async (
  req: Request<{ recipeId: string }>,
  res: Response
) => {
  if (!req.shopId) throw new AppError("Missing shop context", 400);

  await RecipeService.deleteRecipe(req.shopId, req.params.recipeId);

  return res.status(204).send();
};
