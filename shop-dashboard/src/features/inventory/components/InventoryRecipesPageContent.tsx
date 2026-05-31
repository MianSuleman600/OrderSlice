// src/features/inventory/components/InventoryRecipesPageContent.tsx
'use client';

import { useMemo, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useFieldArray, useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { useShop } from '@/src/features/auth/hooks/useShop';
import { useInventory } from '@/src/features/inventory/hooks/useInventory';
import {
  RecipeFormData,
  inventoryModifierSchema,
  recipeSchema,
} from '@/src/features/inventory/schemas/inventorySchemas';
import { InventoryUnit, RecipeModifierType } from '@/src/features/inventory/types';
import { useMenuItems } from '@/src/features/menu/hooks/useMenuItems';
import { ExistingRecipesSection } from './recipes/ExistingRecipesSection';
import { RecipeAdvancedSettingsPanel } from './recipes/RecipeAdvancedSettingsPanel';
import { RecipeIngredientsSection } from './recipes/RecipeIngredientsSection';
import {
  RecipeItemSelectorSection,
  type VariantOption,
} from './recipes/RecipeItemSelectorSection';
import { RecipeModifiersPanel } from './recipes/RecipeModifiersPanel';
import { RecipePageHeader } from './recipes/RecipePageHeader';
import { RecipeSaveSection } from './recipes/RecipeSaveSection';
import { RecipeSidebar } from './recipes/RecipeSidebar';
import {
  buildRecipesWithNames,
  createEmptyIngredient,
  createEmptyModifierDraft,
  createEmptyRecipeDraft,
  getDefaultUnit,
} from './recipes/helpers';
import { LoadingState } from '@/components/ui/loading';

type RecipeFormInput = z.input<typeof recipeSchema>;
type RecipeFormOutput = z.output<typeof recipeSchema>;
type ModifierFormInput = z.input<typeof inventoryModifierSchema>;
type ModifierFormOutput = z.output<typeof inventoryModifierSchema>;

// ─── Helper: load saved draft for a given (menuItemId, variantId) ─────────────
// variantId = null  → base/default recipe (no variant)
// variantId = UUID  → variant-specific recipe
function getDraftForSelection(
  recipes: RecipeFormOutput[],
  menuItemId: string,
  variantId: string | null
): RecipeFormInput {
  if (!menuItemId) return createEmptyRecipeDraft();

  const match = recipes.find(
    (r) =>
      r.menuItemId === menuItemId &&
      (variantId ? r.variantId === variantId : !r.variantId)
  );

  return match ?? createEmptyRecipeDraft();
}

export default function InventoryRecipesPageContent() {
  const { shop, isLoading: isShopLoading } = useShop();
  const { items: menuItems, isLoading: isMenuItemsLoadingRaw } = useMenuItems();
  const {
    items: inventoryItems,
    recipes,
    modifiers,
    upsertRecipe,
    createModifier,
    isSavingRecipe,
    isSavingModifier,
    isRecipesLoading,
    isModifiersLoading,
  } = useInventory();
  const isMenuItemsLoading = Boolean(isMenuItemsLoadingRaw);

  // ── Selection state ───────────────────────────────────────────────────────
  const [selectedMenuItemId, setSelectedMenuItemId] = useState('');
  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(null);

  const [showAdvanced, setShowAdvanced] = useState(false);
  const [showModifiers, setShowModifiers] = useState(false);

  // ── Forms ─────────────────────────────────────────────────────────────────
  const recipeForm = useForm<RecipeFormInput, unknown, RecipeFormOutput>({
    resolver: zodResolver(recipeSchema),
    mode: 'onChange',
    defaultValues: createEmptyRecipeDraft(),
  });

  const modifierForm = useForm<ModifierFormInput, unknown, ModifierFormOutput>({
    resolver: zodResolver(inventoryModifierSchema),
    mode: 'onChange',
    defaultValues: createEmptyModifierDraft(),
  });

  const { append: appendIngredient, replace: replaceIngredients } = useFieldArray({
    control: recipeForm.control,
    name: 'ingredients',
  });

  const recipeDraft = recipeForm.watch() as RecipeFormOutput;
  const modifierDraft = modifierForm.watch() as ModifierFormOutput;

  // ── Derived data ──────────────────────────────────────────────────────────
  const selectedMenuItem = useMemo(
    () => menuItems.find((item) => item.id === selectedMenuItemId),
    [menuItems, selectedMenuItemId]
  );

  // VariantOption[] — each variant as { id (UUID), sizeName, hasRecipe }
  const variantOptions = useMemo<VariantOption[]>(() => {
    if (!selectedMenuItem?.hasVariants) return [];
    return (selectedMenuItem.variants ?? []).map((v) => ({
      id: v.id,
      sizeName: v.sizeName,
      hasRecipe: recipes.some(
        (r) => r.menuItemId === selectedMenuItemId && r.variantId === v.id
      ),
    }));
  }, [selectedMenuItem, recipes, selectedMenuItemId]);

  // Whether a base (all-sizes, variantId = null) recipe exists for this item
  const hasDefaultRecipe = useMemo(
    () =>
      recipes.some(
        (r) => r.menuItemId === selectedMenuItemId && !r.variantId
      ),
    [recipes, selectedMenuItemId]
  );

  // Human-readable size name for the currently selected variant (null → "All Sizes")
  const selectedVariantSizeName = useMemo<string | null>(() => {
    if (selectedVariantId === null) return null;
    return variantOptions.find((v) => v.id === selectedVariantId)?.sizeName ?? null;
  }, [selectedVariantId, variantOptions]);

  // Recipes list with menu item names and variant size names for the table
  const recipesWithNames = useMemo(
    () =>
      buildRecipesWithNames(recipes, menuItems).map((r) => {
        // Resolve the sizeName for each recipe's variantId
        const menuItem = menuItems.find((m) => m.id === r.menuItemId);
        const variantSizeName = r.variantId
          ? (menuItem?.variants ?? []).find((v) => v.id === r.variantId)?.sizeName ?? null
          : null;
        return { ...r, variantSizeName };
      }),
    [menuItems, recipes]
  );

  // Recipe "exists" for the current selection
  const selectedRecipeExists = recipes.some(
    (r) =>
      r.menuItemId === selectedMenuItemId &&
      (selectedVariantId ? r.variantId === selectedVariantId : !r.variantId)
  );

  const isPageBusy =
    isMenuItemsLoading || Boolean(isRecipesLoading) || Boolean(isModifiersLoading);

  const canSave =
    Boolean(selectedMenuItemId) &&
    recipeDraft.ingredients.length > 0 &&
    recipeDraft.ingredients.every(
      (i) => Boolean(i.inventoryItemId) && i.quantity > 0
    );

  // ── Handlers ──────────────────────────────────────────────────────────────

  const handleMenuItemChange = (menuItemId: string) => {
    setSelectedMenuItemId(menuItemId);
    setSelectedVariantId(null);                                        // reset to "All Sizes"
    recipeForm.reset(getDraftForSelection(recipes, menuItemId, null));
  };

  const handleVariantChange = (variantId: string | null) => {
    setSelectedVariantId(variantId);
    recipeForm.reset(getDraftForSelection(recipes, selectedMenuItemId, variantId));
  };

  const handleIngredientItemChange = (index: number, inventoryItemId: string) => {
    const nextId = inventoryItemId === 'none' ? '' : inventoryItemId;
    recipeForm.setValue(`ingredients.${index}.inventoryItemId`, nextId, {
      shouldDirty: true, shouldValidate: true,
    });
    recipeForm.setValue(
      `ingredients.${index}.unit`,
      nextId ? getDefaultUnit(nextId, inventoryItems) : 'g',
      { shouldDirty: true, shouldValidate: true }
    );
  };

  const handleIngredientQtyChange = (index: number, quantity: number) => {
    recipeForm.setValue(`ingredients.${index}.quantity`, quantity, {
      shouldDirty: true, shouldValidate: true,
    });
  };

  const handleIngredientWastageChange = (index: number, wastageFactor: number) => {
    recipeForm.setValue(`ingredients.${index}.wastageFactor`, wastageFactor, {
      shouldDirty: true, shouldValidate: true,
    });
  };

  const handleIngredientUnitChange = (index: number, unit: InventoryUnit) => {
    recipeForm.setValue(`ingredients.${index}.unit`, unit, {
      shouldDirty: true, shouldValidate: true,
    });
  };

  const handleAddIngredient = () => {
    appendIngredient(createEmptyIngredient(recipeDraft.ingredients.length));
  };

  const handleRemoveIngredient = (index: number) => {
    const next = recipeForm
      .getValues('ingredients')
      .filter((_, i) => i !== index)
      .map((ing, i) => ({ ...ing, sortOrder: i }));
    replaceIngredients(next);
  };

  const handleRecipeSave = () => {
    if (!selectedMenuItemId) {
      toast.error('Select a menu item first');
      return;
    }

    void recipeForm.handleSubmit(
      (values) => {
        const payload: RecipeFormData = {
          ...values,
          menuItemId: selectedMenuItemId,
          // null → store as undefined so DB column is NULL (base recipe)
          // UUID → store the variant's UUID
          variantId: selectedVariantId ?? undefined,
        };
        upsertRecipe(payload);
      },
      () => {
        toast.error('Recipe has validation errors — check ingredients');
      }
    )();
  };

  const handleModifierTypeChange = (value: string) => {
    modifierForm.setValue('type', value as RecipeModifierType, {
      shouldDirty: true, shouldValidate: true,
    });
    modifierForm.setValue('inventoryItemId', '', { shouldDirty: true, shouldValidate: true });
    modifierForm.setValue('oldInventoryItemId', '', { shouldDirty: true, shouldValidate: true });
    modifierForm.setValue('newInventoryItemId', '', { shouldDirty: true, shouldValidate: true });
  };

  const handleModifierSave = () => {
    void modifierForm.handleSubmit(
      (values) => {
        createModifier(values, {
          onSuccess: () => modifierForm.reset(createEmptyModifierDraft()),
        });
      },
      () => toast.error('Modifier has validation errors')
    )();
  };

  // Load recipe into the form when clicking Edit from the existing recipes table.
  // variantId is a UUID (or undefined for the base/all-sizes recipe).
  const handleLoadRecipe = (menuItemId: string, variantId?: string) => {
    const nextVariantId = variantId ?? null;
    setSelectedMenuItemId(menuItemId);
    setSelectedVariantId(nextVariantId);
    recipeForm.reset(getDraftForSelection(recipes, menuItemId, nextVariantId));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // ── Guard ─────────────────────────────────────────────────────────────────
  if (isShopLoading || !shop) {
    return <LoadingState className="min-h-[60vh]" label="Loading recipes..." />;
  }

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-4 px-4 py-6">
      <RecipePageHeader
        selectedRecipeExists={selectedRecipeExists}
        isPageBusy={isPageBusy}
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-8">

          {/* Item + variant selector */}
          <RecipeItemSelectorSection
            menuItems={menuItems}
            selectedMenuItemId={selectedMenuItemId}
            selectedVariantId={selectedVariantId}
            selectedMenuItem={selectedMenuItem}
            variantOptions={variantOptions}
            hasDefaultRecipe={hasDefaultRecipe}
            isMenuItemsLoading={isMenuItemsLoading}
            onMenuItemChange={handleMenuItemChange}
            onVariantChange={handleVariantChange}
          />

          {/* Ingredients */}
          <RecipeIngredientsSection
            ingredients={recipeDraft.ingredients}
            inventoryItems={inventoryItems}
            onAddIngredient={handleAddIngredient}
            onRemoveIngredient={handleRemoveIngredient}
            onIngredientItemChange={handleIngredientItemChange}
            onIngredientQtyChange={handleIngredientQtyChange}
          />

          {/* Advanced (wastage, notes, yield, etc.) */}
          <RecipeAdvancedSettingsPanel
            showAdvanced={showAdvanced}
            recipeDraft={recipeDraft}
            inventoryItems={inventoryItems}
            onToggle={() => setShowAdvanced((v) => !v)}
            onPrepTimeChange={(v) =>
              recipeForm.setValue('prepTimeMinutes', v, { shouldDirty: true, shouldValidate: true })
            }
            onYieldQuantityChange={(v) =>
              recipeForm.setValue('yieldQuantity', v, { shouldDirty: true, shouldValidate: true })
            }
            onActiveChange={(checked) =>
              recipeForm.setValue('isActive', checked, { shouldDirty: true, shouldValidate: true })
            }
            onIngredientWastageChange={handleIngredientWastageChange}
            onIngredientUnitChange={handleIngredientUnitChange}
            onInstructionsChange={(v) =>
              recipeForm.setValue('instructions', v, { shouldDirty: true, shouldValidate: true })
            }
            onInternalNotesChange={(v) =>
              recipeForm.setValue('internalNotes', v, { shouldDirty: true, shouldValidate: true })
            }
          />

          {/* Modifiers */}
          <RecipeModifiersPanel
            showModifiers={showModifiers}
            modifierDraft={modifierDraft}
            inventoryItems={inventoryItems}
            modifiersCount={modifiers.length}
            isSavingModifier={isSavingModifier}
            onToggle={() => setShowModifiers((v) => !v)}
            onModifierTypeChange={handleModifierTypeChange}
            onNameChange={(v) =>
              modifierForm.setValue('name', v, { shouldDirty: true, shouldValidate: true })
            }
            onInventoryItemChange={(v) =>
              modifierForm.setValue('inventoryItemId', v === 'none' ? '' : v, {
                shouldDirty: true, shouldValidate: true,
              })
            }
            onOldInventoryItemChange={(v) =>
              modifierForm.setValue('oldInventoryItemId', v === 'none' ? '' : v, {
                shouldDirty: true, shouldValidate: true,
              })
            }
            onNewInventoryItemChange={(v) =>
              modifierForm.setValue('newInventoryItemId', v === 'none' ? '' : v, {
                shouldDirty: true, shouldValidate: true,
              })
            }
            onQuantityDeltaChange={(v) =>
              modifierForm.setValue('quantityDelta', v, { shouldDirty: true, shouldValidate: true })
            }
            onPriceAdjustmentChange={(v) =>
              modifierForm.setValue('priceAdjustment', v, { shouldDirty: true, shouldValidate: true })
            }
            onSave={handleModifierSave}
          />

          {/* Save */}
          <RecipeSaveSection
            selectedRecipeExists={selectedRecipeExists}
            isSavingRecipe={isSavingRecipe}
            canSave={canSave}
            selectedMenuItemId={selectedMenuItemId}
            onSave={handleRecipeSave}
          />
        </div>

        {/* Sidebar */}
        <aside className="space-y-4 lg:col-span-4">
          <div className="space-y-4 lg:sticky lg:top-24">
            <RecipeSidebar
              selectedMenuItem={selectedMenuItem}
              selectedVariantId={selectedVariantId}
              selectedVariantSizeName={selectedVariantSizeName}
              selectedMenuItemId={selectedMenuItemId}
              ingredientsFilledCount={
                recipeDraft.ingredients.filter((i) => i.inventoryItemId).length
              }
              ingredientsCount={recipeDraft.ingredients.length}
              selectedRecipeExists={selectedRecipeExists}
            />
          </div>
        </aside>
      </div>

      {/* Existing Recipes Table */}
      <ExistingRecipesSection
        recipes={recipesWithNames}
        onLoadRecipe={handleLoadRecipe}
      />
    </div>
  );
}