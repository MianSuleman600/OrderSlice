// src/features/inventory/components/recipes/RecipeIngredientsSection.tsx

import { AlertTriangle, FlaskConical, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { RecipeFormData } from '@/src/features/inventory/schemas/inventorySchemas';
import { InventoryItem, InventoryUnit } from '@/src/features/inventory/types';
import { INVENTORY_UNIT_LABELS } from '@/src/features/inventory/utils/constants';
import { getInventoryHealthStatus } from '@/src/features/inventory/utils/inventoryCalculations';
import { cn } from '@/lib/utils';

interface RecipeIngredientsSectionProps {
  ingredients: RecipeFormData['ingredients'];
  inventoryItems: InventoryItem[];
  onAddIngredient: () => void;
  onRemoveIngredient: (index: number) => void;
  onIngredientItemChange: (index: number, value: string) => void;
  onIngredientQtyChange: (index: number, value: number) => void;
}

export function RecipeIngredientsSection({
  ingredients,
  inventoryItems,
  onAddIngredient,
  onRemoveIngredient,
  onIngredientItemChange,
  onIngredientQtyChange,
}: RecipeIngredientsSectionProps) {
  const lowStockCount = ingredients.filter((ing) => {
    if (!ing.inventoryItemId) return false;
    const item = inventoryItems.find((i) => i.id === ing.inventoryItemId);
    if (!item) return false;
    const status = getInventoryHealthStatus(item);
    return status === 'low' || status === 'out';
  }).length;

  return (
    <section className="rounded-xl border border-border bg-card shadow-sm">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-border px-5 py-3.5">
        <div className="flex items-center gap-2">
          <FlaskConical className="h-4 w-4 text-primary" />
          <h2 className="text-sm font-semibold text-foreground">Ingredients</h2>
          {ingredients.length > 0 && (
            <span className="rounded-md bg-muted/60 px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
              {ingredients.length}
            </span>
          )}
          {lowStockCount > 0 && (
            <span className="flex items-center gap-1 rounded-md bg-amber-500/10 px-2 py-0.5 text-[10px] font-semibold text-amber-600 dark:text-amber-400">
              <AlertTriangle className="h-3 w-3" />
              {lowStockCount} low stock
            </span>
          )}
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={onAddIngredient}
          className="h-8 gap-1.5 text-xs"
        >
          <Plus className="h-3.5 w-3.5" />
          Add ingredient
        </Button>
      </div>

      <div className="p-5">
        <p className="mb-4 text-xs text-muted-foreground">
          Add each ingredient and quantity per serving. Units are set from the inventory item.
        </p>

        {/* Column headers */}
        {ingredients.length > 0 && (
          <div className="mb-2 grid grid-cols-[1fr_140px_36px] items-center gap-2 px-1">
            <span className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
              Ingredient
            </span>
            <span className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
              Quantity
            </span>
            <span />
          </div>
        )}

        <div className="space-y-2">
          {ingredients.map((ingredient, index) => {
            const inventoryItem = inventoryItems.find(
              (item) => item.id === ingredient.inventoryItemId,
            );
            const unitLabel = inventoryItem?.unit
              ? (INVENTORY_UNIT_LABELS[inventoryItem.unit as InventoryUnit] ?? inventoryItem.unit)
              : '';

            const stockStatus = inventoryItem ? getInventoryHealthStatus(inventoryItem) : null;
            const isLow = stockStatus === 'low';
            const isOut = stockStatus === 'out';
            const hasStockWarning = isLow || isOut;

            return (
              <div
                key={index}
                className={cn(
                  'rounded-lg border bg-background px-3 py-2 transition-colors',
                  hasStockWarning
                    ? 'border-amber-300 dark:border-amber-700/60'
                    : 'border-border hover:border-primary/30',
                )}
              >
                <div className="grid grid-cols-[1fr_140px_36px] items-center gap-2">
                  <Select
                    value={ingredient.inventoryItemId || 'none'}
                    onValueChange={(value) => onIngredientItemChange(index, value)}
                  >
                    <SelectTrigger className="h-9 border-0 bg-transparent p-0 shadow-none focus:ring-0">
                      <SelectValue placeholder="Select ingredient..." />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">— choose —</SelectItem>
                      {inventoryItems.map((item) => (
                        <SelectItem key={item.id} value={item.id}>
                          {item.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>

                  <div className="flex items-center gap-1.5">
                    <Input
                      className="h-9 w-20 text-right"
                      type="number"
                      step="0.01"
                      min={0}
                      value={ingredient.quantity}
                      onChange={(e) => onIngredientQtyChange(index, Number(e.target.value) || 0)}
                    />
                    {unitLabel && (
                      <span className="min-w-[28px] shrink-0 text-right text-xs font-medium text-muted-foreground">
                        {unitLabel}
                      </span>
                    )}
                  </div>

                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 shrink-0 text-muted-foreground hover:text-destructive"
                    onClick={() => onRemoveIngredient(index)}
                    disabled={ingredients.length === 1}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>

                {/* Inline stock warning */}
                {hasStockWarning && inventoryItem && (
                  <div className="mt-1.5 flex items-center gap-1.5">
                    <AlertTriangle className="h-3 w-3 shrink-0 text-amber-500" />
                    <span className="text-[10px] font-medium text-amber-600 dark:text-amber-400">
                      {isOut
                        ? `Out of stock — 0 ${inventoryItem.unit} available`
                        : `Low stock — ${inventoryItem.currentStock} ${inventoryItem.unit} available (par: ${inventoryItem.parLevel})`}
                    </span>
                  </div>
                )}
              </div>
            );
          })}

          {ingredients.length === 0 && (
            <button
              type="button"
              onClick={onAddIngredient}
              className="flex w-full flex-col items-center justify-center rounded-lg border border-dashed border-border py-10 text-center transition-colors hover:border-primary/40 hover:bg-muted/20"
            >
              <Plus className="mb-2 h-6 w-6 text-muted-foreground/40" />
              <p className="text-sm font-medium text-muted-foreground">No ingredients yet</p>
              <p className="mt-0.5 text-xs text-muted-foreground/60">
                Click to add your first ingredient
              </p>
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
