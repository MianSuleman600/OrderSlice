// src/features/recipes/recipe.routes.ts

import { Router } from "express";
import { asyncHandler } from "../../utils/asyncHandler.js";
import * as RecipeController from "./recipe.controller.js";

const router = Router();

router.post("/",    asyncHandler(RecipeController.upsertRecipe));
router.get("/",     asyncHandler(RecipeController.getRecipes));
router.get("/:recipeId",  asyncHandler(RecipeController.getRecipeById));
router.patch("/:recipeId", asyncHandler(RecipeController.updateRecipe));
router.delete("/:recipeId", asyncHandler(RecipeController.deleteRecipe));

export default router;