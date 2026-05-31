// src/features/inventory/components/recipes/RecipeItemSelectorSection.tsx
'use client';

import { CheckCircle2, Circle, Info, UtensilsCrossed } from 'lucide-react';
import { MenuItem } from '@/src/features/menu/types';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { cn } from '@/lib/utils';

export interface VariantOption {
  id: string;        // UUID — stored as variantId in DB
  sizeName: string;  // Display label
  hasRecipe: boolean;
}

interface RecipeItemSelectorSectionProps {
  menuItems: MenuItem[];
  selectedMenuItemId: string;
  /** null → "All Sizes / Default" recipe (variantId = null in DB); UUID → specific variant */
  selectedVariantId: string | null;
  selectedMenuItem?: MenuItem;
  variantOptions: VariantOption[];
  /** Whether a base (all-sizes) recipe already exists for this menu item */
  hasDefaultRecipe: boolean;
  isMenuItemsLoading: boolean;
  onMenuItemChange: (menuItemId: string) => void;
  /** Emits null for default/all-sizes, UUID for a specific variant */
  onVariantChange: (variantId: string | null) => void;
}

export function RecipeItemSelectorSection({
  menuItems,
  selectedMenuItemId,
  selectedVariantId,
  selectedMenuItem,
  variantOptions,
  hasDefaultRecipe,
  isMenuItemsLoading,
  onMenuItemChange,
  onVariantChange,
}: RecipeItemSelectorSectionProps) {
  const hasVariants = selectedMenuItem?.hasVariants && variantOptions.length > 0;
  const configuredCount = variantOptions.filter((v) => v.hasRecipe).length;

  const selectedVariantSizeName =
    selectedVariantId !== null
      ? (variantOptions.find((v) => v.id === selectedVariantId)?.sizeName ?? 'Unknown size')
      : null;

  return (
    <section className="rounded-xl border border-border bg-card shadow-sm">
      {/* Header */}
      <div className="border-b border-border px-5 py-4">
        <div className="flex items-center gap-2">
          <UtensilsCrossed className="h-4 w-4 text-primary" />
          <h2 className="text-sm font-semibold text-foreground">Select Item</h2>
        </div>
        <p className="mt-0.5 text-xs text-muted-foreground">
          Choose a menu item then configure a recipe per size or one default for all sizes.
        </p>
      </div>

      <div className="space-y-5 p-5">
        {/* Menu Item Selector */}
        <div className="space-y-1.5">
          <label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Menu Item <span className="text-destructive">*</span>
          </label>
          <Select
            value={selectedMenuItemId || 'none'}
            onValueChange={(value) => onMenuItemChange(value === 'none' ? '' : value)}
            disabled={isMenuItemsLoading}
          >
            <SelectTrigger className="w-full">
              <SelectValue
                placeholder={isMenuItemsLoading ? 'Loading...' : 'Choose menu item...'}
              />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none" disabled>
                — choose a menu item —
              </SelectItem>
              {menuItems.map((item) => (
                <SelectItem key={item.id} value={item.id}>
                  {item.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Variant Tab Selector — only shown for items with variants */}
        {hasVariants && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Recipe Scope
              </label>
              <span className="rounded-md bg-muted/60 px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                {configuredCount} / {variantOptions.length} sizes configured
              </span>
            </div>

            {/* Tab strip */}
            <div className="flex flex-wrap gap-2">
              {/* Default / All Sizes tab */}
              <VariantTab
                label="All Sizes"
                sublabel="Default"
                isSelected={selectedVariantId === null}
                hasRecipe={hasDefaultRecipe}
                isDefault
                onClick={() => onVariantChange(null)}
              />

              {/* Per-variant tabs */}
              {variantOptions.map((variant) => (
                <VariantTab
                  key={variant.id}
                  label={variant.sizeName}
                  isSelected={selectedVariantId === variant.id}
                  hasRecipe={variant.hasRecipe}
                  onClick={() => onVariantChange(variant.id)}
                />
              ))}
            </div>

            {/* Contextual hint — no emojis, use icon */}
            <div className="flex items-start gap-1.5 rounded-lg bg-muted/40 px-3 py-2">
              <Info className="mt-0.5 h-3 w-3 shrink-0 text-muted-foreground" />
              <p className="text-[11px] leading-relaxed text-muted-foreground">
                {selectedVariantId === null
                  ? `Editing the default recipe — applies when no size-specific recipe exists.`
                  : `Editing recipe for "${selectedVariantSizeName}" only — other sizes are unaffected.`}
              </p>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

// ─── VariantTab ───────────────────────────────────────────────────────────────

function VariantTab({
  label,
  sublabel,
  isSelected,
  hasRecipe,
  isDefault = false,
  onClick,
}: {
  label: string;
  sublabel?: string;
  isSelected: boolean;
  hasRecipe: boolean;
  isDefault?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'flex items-center gap-2 rounded-lg border px-3.5 py-2 text-sm font-medium transition-all duration-150',
        isSelected
          ? 'border-primary bg-primary text-primary-foreground shadow-sm'
          : 'border-border bg-background text-muted-foreground hover:border-primary/40 hover:bg-muted hover:text-foreground'
      )}
    >
      {/* Recipe status icon */}
      {hasRecipe ? (
        <CheckCircle2
          className={cn(
            'h-3.5 w-3.5 shrink-0',
            isSelected ? 'text-primary-foreground/80' : 'text-emerald-500'
          )}
        />
      ) : (
        <Circle
          className={cn(
            'h-3.5 w-3.5 shrink-0',
            isSelected ? 'text-primary-foreground/50' : 'text-muted-foreground/40'
          )}
        />
      )}

      <span className="leading-none">
        {label}
        {sublabel && (
          <span
            className={cn(
              'ml-1 text-[10px]',
              isSelected ? 'text-primary-foreground/60' : 'text-muted-foreground/60'
            )}
          >
            ({sublabel})
          </span>
        )}
      </span>
    </button>
  );
}