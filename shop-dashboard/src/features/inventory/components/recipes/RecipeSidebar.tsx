// src/features/inventory/components/recipes/RecipeSidebar.tsx

import { LayoutDashboard, Lightbulb, Save } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ButtonLoadingContent } from '@/components/ui/loading';
import { MenuItem } from '@/src/features/menu/types';

interface RecipeSidebarProps {
  selectedMenuItem?: MenuItem;
  selectedVariantId: string | null;
  selectedVariantSizeName: string | null;
  selectedMenuItemId: string;
  ingredientsFilledCount: number;
  ingredientsCount: number;
  selectedRecipeExists: boolean;
  canSave: boolean;
  isSavingRecipe: boolean;
  onSave: () => void;
}

export function RecipeSidebar({
  selectedMenuItem,
  selectedVariantId,
  selectedVariantSizeName,
  selectedMenuItemId,
  ingredientsFilledCount,
  ingredientsCount,
  selectedRecipeExists,
  canSave,
  isSavingRecipe,
  onSave,
}: RecipeSidebarProps) {
  return (
    <>
      {/* Summary Card */}
      <section className="rounded-xl border border-border bg-card shadow-sm">
        <div className="border-b border-border px-5 py-3.5">
          <div className="flex items-center gap-2">
            <LayoutDashboard className="h-4 w-4 text-primary" />
            <h3 className="text-xs font-semibold uppercase tracking-wider text-primary">
              Summary
            </h3>
          </div>
        </div>

        <div className="space-y-1 p-4">
          <SummaryRow
            label="Item"
            value={
              selectedMenuItem?.name ?? (
                <span className="italic text-muted-foreground">None selected</span>
              )
            }
          />

          {selectedMenuItem?.hasVariants && (
            <SummaryRow
              label="Size"
              value={
                selectedVariantId === null
                  ? 'All Sizes (Default)'
                  : (selectedVariantSizeName ?? 'Unknown')
              }
            />
          )}

          <SummaryRow
            label="Ingredients"
            value={
              <span>
                <span className="font-semibold text-foreground">{ingredientsFilledCount}</span>
                <span className="text-muted-foreground"> / {ingredientsCount} filled</span>
              </span>
            }
          />

          <div className="flex items-center justify-between rounded-lg bg-muted/30 px-3 py-2.5">
            <span className="text-xs text-muted-foreground">Status</span>
            {selectedMenuItemId ? (
              <Badge
                variant={selectedRecipeExists ? 'secondary' : 'outline'}
                className="text-[10px]"
              >
                {selectedRecipeExists ? 'Updating existing' : 'New recipe'}
              </Badge>
            ) : (
              <Badge variant="outline" className="text-[10px] text-muted-foreground">
                —
              </Badge>
            )}
          </div>

          {ingredientsCount > 0 && (
            <div className="pt-1">
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-primary transition-all duration-300"
                  style={{
                    width:
                      ingredientsCount > 0
                        ? `${(ingredientsFilledCount / ingredientsCount) * 100}%`
                        : '0%',
                  }}
                />
              </div>
              <p className="mt-1 text-right text-[10px] text-muted-foreground">
                {ingredientsFilledCount === ingredientsCount && ingredientsCount > 0
                  ? 'All filled'
                  : `${ingredientsCount - ingredientsFilledCount} remaining`}
              </p>
            </div>
          )}

          {/* Save CTA — always visible when an item is selected */}
          {selectedMenuItemId && (
            <div className="pt-3">
              <Button
                onClick={onSave}
                disabled={!canSave || isSavingRecipe}
                size="sm"
                className="w-full gap-2"
              >
                {isSavingRecipe ? (
                  <ButtonLoadingContent label="Saving..." />
                ) : (
                  <>
                    <Save className="h-3.5 w-3.5" />
                    {selectedRecipeExists ? 'Update Recipe' : 'Save Recipe'}
                  </>
                )}
              </Button>
              {!canSave && (
                <p className="mt-1.5 text-center text-[10px] text-muted-foreground">
                  {ingredientsCount === 0
                    ? 'Add at least one ingredient'
                    : 'Fill all ingredients first'}
                </p>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Tip Card */}
      <section className="rounded-xl border border-border bg-card shadow-sm">
        <div className="border-b border-border px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Lightbulb className="h-4 w-4 text-amber-500" />
            <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Tip
            </h3>
          </div>
        </div>
        <div className="p-4">
          <p className="text-xs leading-relaxed text-muted-foreground">
            {selectedMenuItemId
              ? selectedMenuItem?.hasVariants
                ? 'Each size can have its own recipe. Select a size tab above or set a default that applies to all sizes.'
                : 'Add ingredients per serving. Inventory is deducted automatically when a sale is recorded.'
              : 'Start by selecting the menu item you want to build a recipe for.'}
          </p>
        </div>
      </section>
    </>
  );
}

function SummaryRow({
  label,
  value,
}: {
  label: string;
  value: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between rounded-lg bg-muted/30 px-3 py-2.5">
      <span className="text-xs text-muted-foreground">{label}</span>
      <span className="max-w-[60%] truncate text-right text-xs font-semibold text-foreground">
        {value}
      </span>
    </div>
  );
}
