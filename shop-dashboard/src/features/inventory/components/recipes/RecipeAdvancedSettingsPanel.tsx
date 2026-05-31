// src/features/inventory/components/recipes/RecipeAdvancedSettingsPanel.tsx

import { ChevronDown, ChevronUp, SlidersHorizontal } from 'lucide-react';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { RecipeFormData } from '@/src/features/inventory/schemas/inventorySchemas';
import { InventoryItem, InventoryUnit } from '@/src/features/inventory/types';
import { INVENTORY_UNIT_LABELS } from '@/src/features/inventory/utils/constants';

interface RecipeAdvancedSettingsPanelProps {
  showAdvanced: boolean;
  recipeDraft: RecipeFormData;
  inventoryItems: InventoryItem[];
  onToggle: () => void;
  onPrepTimeChange: (value: number) => void;
  onYieldQuantityChange: (value: number) => void;
  onActiveChange: (checked: boolean) => void;
  onIngredientWastageChange: (index: number, value: number) => void;
  onIngredientUnitChange: (index: number, value: InventoryUnit) => void;
  onInstructionsChange: (value: string) => void;
  onInternalNotesChange: (value: string) => void;
}

export function RecipeAdvancedSettingsPanel({
  showAdvanced,
  recipeDraft,
  inventoryItems,
  onToggle,
  onPrepTimeChange,
  onYieldQuantityChange,
  onActiveChange,
  onIngredientWastageChange,
  onIngredientUnitChange,
  onInstructionsChange,
  onInternalNotesChange,
}: RecipeAdvancedSettingsPanelProps) {
  const ingredientsWithItems = recipeDraft.ingredients.filter((ing) => {
    return inventoryItems.some((item) => item.id === ing.inventoryItemId);
  });

  return (
    <div className="rounded-xl border border-border bg-card shadow-sm">
      {/* Toggle header */}
      <button
        type="button"
        className="flex w-full items-center justify-between px-5 py-4 transition-colors hover:bg-muted/20"
        onClick={onToggle}
      >
        <span className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
          <SlidersHorizontal className="h-4 w-4" />
          Advanced Settings
          <span className="text-xs font-normal opacity-60">(optional)</span>
        </span>
        {showAdvanced ? (
          <ChevronUp className="h-4 w-4 text-muted-foreground" />
        ) : (
          <ChevronDown className="h-4 w-4 text-muted-foreground" />
        )}
      </button>

      {showAdvanced && (
        <div className="space-y-6 border-t border-border px-5 pb-5 pt-5">
          <p className="text-xs text-muted-foreground">
            These fields are optional and less frequently edited.
          </p>

          {/* Prep time, yield, active */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <FieldGroup label="Prep Time (min)">
              <Input
                type="number"
                min={0}
                className="h-9"
                value={recipeDraft.prepTimeMinutes ?? 0}
                onChange={(e) => onPrepTimeChange(Number(e.target.value) || 0)}
              />
            </FieldGroup>

            <FieldGroup label="Yield Quantity">
              <Input
                type="number"
                min={1}
                className="h-9"
                value={recipeDraft.yieldQuantity}
                onChange={(e) => onYieldQuantityChange(Number(e.target.value) || 1)}
              />
            </FieldGroup>

            <FieldGroup label="Active">
              <div className="flex h-9 items-center gap-2 rounded-md border border-border bg-background px-3">
                <Switch checked={recipeDraft.isActive} onCheckedChange={onActiveChange} />
                <span className="text-sm text-foreground">
                  {recipeDraft.isActive ? 'Active' : 'Inactive'}
                </span>
              </div>
            </FieldGroup>
          </div>

          {/* Wastage Factors */}
          <div className="space-y-3">
            <SectionLabel>Wastage Factors</SectionLabel>
            {ingredientsWithItems.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                Add ingredients first to configure wastage.
              </p>
            ) : (
              <div className="space-y-2">
                {recipeDraft.ingredients.map((ingredient, index) => {
                  const inventoryItem = inventoryItems.find(
                    (item) => item.id === ingredient.inventoryItemId
                  );
                  if (!inventoryItem) return null;

                  return (
                    <div
                      key={index}
                      className="flex items-center gap-3 rounded-lg border border-border bg-background px-3 py-2.5"
                    >
                      <span className="flex-1 text-sm font-medium text-foreground">
                        {inventoryItem.name}
                      </span>
                      <div className="flex items-center gap-2">
                        <label className="text-xs text-muted-foreground">Factor</label>
                        <Input
                          className="h-8 w-20 text-right"
                          type="number"
                          step="0.1"
                          min={1}
                          max={2}
                          value={ingredient.wastageFactor}
                          onChange={(e) =>
                            onIngredientWastageChange(index, Number(e.target.value) || 1)
                          }
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Unit Override */}
          <div className="space-y-3">
            <SectionLabel>Unit Override</SectionLabel>
            {ingredientsWithItems.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                Add ingredients first to override units.
              </p>
            ) : (
              <div className="space-y-2">
                {recipeDraft.ingredients.map((ingredient, index) => {
                  const inventoryItem = inventoryItems.find(
                    (item) => item.id === ingredient.inventoryItemId
                  );
                  if (!inventoryItem) return null;

                  return (
                    <div
                      key={index}
                      className="flex items-center gap-3 rounded-lg border border-border bg-background px-3 py-2.5"
                    >
                      <span className="flex-1 text-sm font-medium text-foreground">
                        {inventoryItem.name}
                      </span>
                      <Select
                        value={ingredient.unit}
                        onValueChange={(value) =>
                          onIngredientUnitChange(index, value as InventoryUnit)
                        }
                      >
                        <SelectTrigger className="h-8 w-28">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {Object.entries(INVENTORY_UNIT_LABELS).map(([key, label]) => (
                            <SelectItem key={key} value={key}>
                              {label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Instructions & Notes */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <FieldGroup label="Instructions">
              <Textarea
                value={recipeDraft.instructions}
                onChange={(e) => onInstructionsChange(e.target.value)}
                className="min-h-[80px] resize-none text-sm"
                placeholder="How to prepare this item..."
              />
            </FieldGroup>

            <FieldGroup label="Internal Notes">
              <Textarea
                value={recipeDraft.internalNotes}
                onChange={(e) => onInternalNotesChange(e.target.value)}
                className="min-h-[80px] resize-none text-sm"
                placeholder="Notes for your team..."
              />
            </FieldGroup>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Local helpers ────────────────────────────────────────────────────────────

function FieldGroup({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <label className="text-xs font-semibold text-muted-foreground">{label}</label>
      {children}
    </div>
  );
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
      {children}
    </p>
  );
}