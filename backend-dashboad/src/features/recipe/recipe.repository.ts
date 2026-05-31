// src/features/recipe/recipe.repository.ts
//
// Data-access layer for recipes and recipe ingredients.

import type { Prisma } from "../../../generated/prisma/client.js";
import { prisma } from "../../config/prisma.js";

const recipeInclude = {
  variant:     { select: { id: true, sizeName: true } },
  ingredients: { orderBy: { sortOrder: "asc" as const } },
} satisfies Prisma.RecipeInclude;

const recipeWithModifiersInclude = {
  ...recipeInclude,
  modifiers: true,
} satisfies Prisma.RecipeInclude;

export const RecipeRepository = {
  transaction: prisma.$transaction.bind(prisma),

  async findByCompoundKeyInTx(
    tx: Prisma.TransactionClient,
    shopId: string,
    menuItemId: string,
    variantId: string | null,
  ) {
    return tx.recipe.findUnique({
      where: {
        shopId_menuItemId_variantId: {
          shopId,
          menuItemId,
          variantId: variantId as string,
        },
      },
    });
  },

  async findMenuItemInTx(tx: Prisma.TransactionClient, shopId: string, menuItemId: string) {
    return tx.menuItem.findFirst({
      where:  { id: menuItemId, shopId },
    });
  },

  async findVariantInTx(
    tx: Prisma.TransactionClient,
    shopId: string,
    menuItemId: string,
    variantId: string,
  ) {
    return tx.variant.findFirst({
      where:  { id: variantId, menuItemId, shopId },
    });
  },

  async createInTx(tx: Prisma.TransactionClient, data: Prisma.RecipeCreateInput) {
    return tx.recipe.create({ data });
  },

  async updateInTx(tx: Prisma.TransactionClient, recipeId: string, data: Prisma.RecipeUpdateInput) {
    return tx.recipe.update({ where: { id: recipeId }, data });
  },

  async deleteIngredientsInTx(tx: Prisma.TransactionClient, recipeId: string) {
    return tx.recipeIngredient.deleteMany({ where: { recipeId } });
  },

  async createIngredientsInTx(tx: Prisma.TransactionClient, data: Prisma.RecipeIngredientCreateManyInput[]) {
    return tx.recipeIngredient.createMany({ data });
  },

  async findByIdWithRelationsInTx(tx: Prisma.TransactionClient, recipeId: string) {
    return tx.recipe.findUnique({
      where:   { id: recipeId },
      include: recipeInclude,
    });
  },

  async findByIdInTx(tx: Prisma.TransactionClient, shopId: string, recipeId: string) {
    return tx.recipe.findFirst({ where: { id: recipeId, shopId } });
  },

  async findByIdWithModifiers(shopId: string, recipeId: string) {
    return prisma.recipe.findFirst({
      where:   { id: recipeId, shopId },
      include: recipeWithModifiersInclude,
    });
  },

  async findMany(shopId: string) {
    return prisma.recipe.findMany({
      where:   { shopId },
      orderBy: { createdAt: "desc" },
      include: {
        variant:     { select: { id: true, sizeName: true } },
        ingredients: { select: { id: true } },
      },
    });
  },

  async findByShop(shopId: string, recipeId: string) {
    return prisma.recipe.findFirst({ where: { id: recipeId, shopId } });
  },

  async deleteById(recipeId: string) {
    return prisma.recipe.delete({ where: { id: recipeId } });
  },
};
