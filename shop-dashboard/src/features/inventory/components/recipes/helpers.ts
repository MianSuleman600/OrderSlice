//H:\OrderSlice\project\shop-dashboard\src\features\inventory\components\recipes\helpers.ts
import { MenuItem } from '@/src/features/menu/types';
import {
  InventoryModifierFormData,
  RecipeFormData,
} from '@/src/features/inventory/schemas/inventorySchemas';
import { InventoryItem, InventoryUnit, Recipe } from '@/src/features/inventory/types';

export interface RecipeWithMenuName extends Recipe {
  menuItemName: string;
}

export const createEmptyIngredient = (
  sortOrder: number
): RecipeFormData['ingredients'][number] => ({
  inventoryItemId: '',
  quantity: 1,
  unit: 'g',
  wastageFactor: 1,
  isCritical: true,
  sortOrder,
});

export const createEmptyRecipeDraft = (
  menuItemId = '',
  variantId = ''
): RecipeFormData => ({
  menuItemId,
  variantId,
  yieldQuantity: 1,
  prepTimeMinutes: 0,
  instructions: '',
  internalNotes: '',
  isActive: true,
  ingredients: [createEmptyIngredient(0)],
});

export const createEmptyModifierDraft = (): InventoryModifierFormData => ({
  name: '',
  type: 'add',
  inventoryItemId: '',
  oldInventoryItemId: '',
  newInventoryItemId: '',
  quantityDelta: 1,
  priceAdjustment: 0,
  isActive: true,
});

export const getDraftForSelection = (
  recipes: Recipe[],
  menuItemId: string,
  variantId: string
): RecipeFormData => {
  const existingRecipe = recipes.find(
    (recipe) =>
      recipe.menuItemId === menuItemId &&
      (recipe.variantId || '') === (variantId || '')
  );

  if (!existingRecipe) {
    return createEmptyRecipeDraft(menuItemId, variantId);
  }

  return {
    menuItemId: existingRecipe.menuItemId,
    variantId: existingRecipe.variantId || '',
    yieldQuantity: existingRecipe.yieldQuantity,
    prepTimeMinutes: existingRecipe.prepTimeMinutes ?? 0,
    instructions: existingRecipe.instructions ?? '',
    internalNotes: existingRecipe.internalNotes ?? '',
    isActive: existingRecipe.isActive,
    ingredients: existingRecipe.ingredients.map((ingredient, index) => ({
      inventoryItemId: ingredient.inventoryItemId,
      quantity: ingredient.quantity,
      unit: ingredient.unit,
      wastageFactor: ingredient.wastageFactor,
      isCritical: ingredient.isCritical,
      sortOrder: ingredient.sortOrder ?? index,
    })),
  };
};

export const getDefaultUnit = (
  inventoryItemId: string,
  inventoryItems: InventoryItem[]
): InventoryUnit => {
  const item = inventoryItems.find((inventoryItem) => inventoryItem.id === inventoryItemId);
  return item?.unit ?? 'g';
};

export const buildRecipesWithNames = (
  recipes: Recipe[],
  menuItems: MenuItem[]
): RecipeWithMenuName[] => {
  const menuNameById = new Map(menuItems.map((menuItem) => [menuItem.id, menuItem.name]));

  return recipes.map((recipe) => ({
    ...recipe,
    menuItemName: menuNameById.get(recipe.menuItemId) ?? recipe.menuItemId,
  }));
};

