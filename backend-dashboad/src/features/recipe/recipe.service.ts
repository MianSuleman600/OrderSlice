// src/features/recipes/recipe.service.ts
//
// Business logic layer — delegates DB access to the repository.

import { Decimal } from "@prisma/client/runtime/client";
import { RecipeRepository } from "./recipe.repository.js";
import { AppError } from "../../utils/AppError.js";
import type { RecipeCreateDTO, RecipeUpdateDTO } from "./recipe.schema.js";

// ─── Helper ───────────────────────────────────────────────────────────────────

function normaliseVariantId(variantId?: string): string | null {
  return variantId && variantId.trim() !== "" ? variantId : null;
}


export async function upsertRecipe(shopId: string, data: RecipeCreateDTO) {
  const variantId = normaliseVariantId(data.variantId);

  return RecipeRepository.transaction(async (tx) => {

    const menuItem = await RecipeRepository.findMenuItemInTx(tx, shopId, data.menuItemId);
    if (!menuItem) {
      throw new AppError("Menu item not found", 404);
    }

    if (variantId) {
      const variant = await RecipeRepository.findVariantInTx(tx, shopId, data.menuItemId, variantId);
      if (!variant) {
        throw new AppError("Variant not found for this menu item", 404);
      }
    }

    const existing = await RecipeRepository.findByCompoundKeyInTx(tx, shopId, data.menuItemId, variantId);

    let recipeId: string;
    let created: boolean;

    if (existing) {
      
      await RecipeRepository.updateInTx(tx, existing.id, {
        yieldQuantity: data.yieldQuantity,
        prepTimeMinutes: data.prepTimeMinutes ?? null,
        instructions: data.instructions ?? null,
        internalNotes: data.internalNotes ?? null,
        isActive: data.isActive,
        updatedAt: new Date(),
      });

      recipeId = existing.id;
      created = false;
    } else {
      
      const recipe = await RecipeRepository.createInTx(tx, {
        shop:       { connect: { id: shopId } },
        menuItem:   { connect: { id: data.menuItemId } },
        ...(variantId ? { variant: { connect: { id: variantId } } } : {}),
        yieldQuantity: data.yieldQuantity,
        prepTimeMinutes: data.prepTimeMinutes ?? null,
        instructions: data.instructions ?? null,
        internalNotes: data.internalNotes ?? null,
        isActive: data.isActive,
      });

      recipeId = recipe.id;
      created = true;
    }

    await RecipeRepository.deleteIngredientsInTx(tx, recipeId);

    if (data.ingredients.length > 0) {
      await RecipeRepository.createIngredientsInTx(
        tx,
        data.ingredients.map((ing) => ({
          recipeId,
          shopId,
          inventoryItemId: ing.inventoryItemId,
          quantity: new Decimal(ing.quantity),
          unit: ing.unit,
          wastageFactor: new Decimal(ing.wastageFactor),
          isCritical: ing.isCritical,
          sortOrder: ing.sortOrder,
        })),
      );
    }

    const result = await RecipeRepository.findByIdWithRelationsInTx(tx, recipeId);

    return { recipe: result, created };
  });
}

export async function updateRecipe(
  shopId: string,
  recipeId: string,
  data: RecipeUpdateDTO
) {
  return RecipeRepository.transaction(async (tx) => {
    const recipe = await RecipeRepository.findByIdInTx(tx, shopId, recipeId);
    if (!recipe) {
      throw new AppError("Recipe not found", 404);
    }

    await RecipeRepository.updateInTx(tx, recipeId, {
      ...(data.yieldQuantity !== undefined && { yieldQuantity: data.yieldQuantity }),
      ...(data.prepTimeMinutes !== undefined && { prepTimeMinutes: data.prepTimeMinutes }),
      ...(data.instructions !== undefined && { instructions: data.instructions }),
      ...(data.internalNotes !== undefined && { internalNotes: data.internalNotes }),
      ...(data.isActive !== undefined && { isActive: data.isActive }),
      updatedAt: new Date(),
    });

    if (data.ingredients) {
      await RecipeRepository.deleteIngredientsInTx(tx, recipeId);

      if (data.ingredients.length > 0) {
        await RecipeRepository.createIngredientsInTx(
          tx,
          data.ingredients.map((ing) => ({
            recipeId,
            shopId,
            inventoryItemId: ing.inventoryItemId,
            quantity: new Decimal(ing.quantity),
            unit: ing.unit,
            wastageFactor: new Decimal(ing.wastageFactor),
            isCritical: ing.isCritical,
            sortOrder: ing.sortOrder,
          })),
        );
      }
    }

    return true;
  });
}

export async function getRecipeById(shopId: string, recipeId: string) {
  const recipe = await RecipeRepository.findByIdWithModifiers(shopId, recipeId);

  if (!recipe) {
    throw new AppError("Recipe not found", 404);
  }

  return recipe;
}

export async function getRecipes(shopId: string) {
  return RecipeRepository.findMany(shopId);
}

export async function deleteRecipe(shopId: string, recipeId: string) {
  const recipe = await RecipeRepository.findByShop(shopId, recipeId);

  if (!recipe) {
    throw new AppError("Recipe not found", 404);
  }

  await RecipeRepository.deleteById(recipeId);

  return true;
}