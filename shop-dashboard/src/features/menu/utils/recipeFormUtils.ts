import { MenuItem } from '@/src/features/menu/types';
import { MenuItemFormData, RecipeDraft, RecipeIngredientDraft } from '@/src/features/menu/schemas/itemSchemas';
import {
  MenuItemRecipeSyncFormData,
  RecipeUpsertFormData,
} from '@/src/features/inventory/schemas/inventorySchemas';
import { Recipe } from '@/src/features/inventory/types';

const EMPTY_RECIPE: RecipeDraft = {
  yieldQuantity: 1,
  prepTimeMinutes: undefined,
  isActive: true,
  instructions: '',
  internalNotes: '',
  ingredients: [],
};

const normalizeIngredient = (
  ingredient: Partial<RecipeIngredientDraft>,
  index: number
): RecipeIngredientDraft | null => {
  if (!ingredient.inventoryItemId?.trim()) return null;
  if (!ingredient.unit) return null;
  if (!ingredient.quantity || ingredient.quantity <= 0) return null;

  return {
    inventoryItemId: ingredient.inventoryItemId,
    quantity: ingredient.quantity,
    unit: ingredient.unit,
    wastageFactor: ingredient.wastageFactor ?? 1,
    isCritical: ingredient.isCritical ?? true,
    sortOrder: ingredient.sortOrder ?? index,
  };
};

export const createEmptyRecipeDraft = (): RecipeDraft => ({
  ...EMPTY_RECIPE,
  ingredients: [],
});

export const normalizeRecipeDraft = (draft?: Partial<RecipeDraft>): RecipeDraft => ({
  yieldQuantity: draft?.yieldQuantity && draft.yieldQuantity > 0 ? draft.yieldQuantity : 1,
  prepTimeMinutes: draft?.prepTimeMinutes,
  isActive: draft?.isActive ?? true,
  instructions: draft?.instructions ?? '',
  internalNotes: draft?.internalNotes ?? '',
  ingredients:
    draft?.ingredients
      ?.map((ingredient, index) => normalizeIngredient(ingredient, index))
      .filter((row): row is RecipeIngredientDraft => !!row) ?? [],
});

const toRecipeUpsert = (draft: RecipeDraft, variantId?: string): RecipeUpsertFormData | null => {
  if (draft.ingredients.length === 0) return null;
  return {
    variantId: variantId || '',
    yieldQuantity: draft.yieldQuantity,
    prepTimeMinutes: draft.prepTimeMinutes,
    instructions: draft.instructions || '',
    internalNotes: draft.internalNotes || '',
    isActive: draft.isActive,
    ingredients: draft.ingredients.map((ingredient, index) => ({
      inventoryItemId: ingredient.inventoryItemId,
      quantity: ingredient.quantity,
      unit: ingredient.unit,
      wastageFactor: ingredient.wastageFactor,
      isCritical: ingredient.isCritical,
      sortOrder: ingredient.sortOrder ?? index,
    })),
  };
};

export const buildMenuItemRecipeSyncPayload = (
  menuItemId: string,
  data: MenuItemFormData
): MenuItemRecipeSyncFormData => {
  if (!data.trackInventory || data.inventoryTrackingMode !== 'recipe') {
    return { menuItemId, recipes: [] };
  }

  if (data.hasVariants) {
    const variants = data.variants ?? [];
    const variantRecipes = data.variantRecipes ?? [];
    const recipes = variants
      .map((variant, index) => {
        const draft = normalizeRecipeDraft(variantRecipes[index]);
        return toRecipeUpsert(draft, variant.sizeName);
      })
      .filter((row): row is RecipeUpsertFormData => !!row);

    return { menuItemId, recipes };
  }

  const baseDraft = normalizeRecipeDraft(data.recipe);
  const baseRecipe = toRecipeUpsert(baseDraft);
  return {
    menuItemId,
    recipes: baseRecipe ? [baseRecipe] : [],
  };
};

const toDraftFromRecipe = (recipe?: Recipe): RecipeDraft => {
  if (!recipe) return createEmptyRecipeDraft();
  return normalizeRecipeDraft({
    yieldQuantity: recipe.yieldQuantity,
    prepTimeMinutes: recipe.prepTimeMinutes,
    isActive: recipe.isActive,
    instructions: recipe.instructions ?? '',
    internalNotes: recipe.internalNotes ?? '',
    ingredients: recipe.ingredients.map((ingredient) => ({
      inventoryItemId: ingredient.inventoryItemId,
      quantity: ingredient.quantity,
      unit: ingredient.unit,
      wastageFactor: ingredient.wastageFactor,
      isCritical: ingredient.isCritical,
      sortOrder: ingredient.sortOrder,
    })),
  });
};

export const buildFormRecipesFromInventoryRecipes = (
  item: MenuItem,
  inventoryRecipes: Recipe[]
): { recipe: RecipeDraft; variantRecipes: RecipeDraft[] } => {
  if (!item.hasVariants) {
    const baseRecipe =
      inventoryRecipes.find((row) => !row.variantId) ??
      inventoryRecipes.find((row) => row.menuItemId === item.id);

    return {
      recipe: toDraftFromRecipe(baseRecipe),
      variantRecipes: [],
    };
  }

  const variants = item.variants ?? [];
  const byVariant = new Map(
    inventoryRecipes.map((row) => [row.variantId || '__base__', row])
  );

  return {
    recipe: createEmptyRecipeDraft(),
    variantRecipes: variants.map((variant) =>
      toDraftFromRecipe(byVariant.get(variant.id) ?? byVariant.get(variant.sizeName))
    ),
  };
};


