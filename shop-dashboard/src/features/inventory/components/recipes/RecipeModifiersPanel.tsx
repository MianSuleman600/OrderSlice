// src/features/inventory/components/recipes/RecipeModifiersPanel.tsx

import { ChevronDown, ChevronUp, Layers } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { InventoryModifierFormData } from '@/src/features/inventory/schemas/inventorySchemas';
import { InventoryItem } from '@/src/features/inventory/types';
import { RECIPE_MODIFIER_TYPE_LABELS } from '@/src/features/inventory/utils/constants';
import { ButtonLoadingContent } from '@/components/ui/loading';

interface RecipeModifiersPanelProps {
  showModifiers: boolean;
  modifierDraft: InventoryModifierFormData;
  inventoryItems: InventoryItem[];
  modifiersCount: number;
  isSavingModifier: boolean;
  onToggle: () => void;
  onModifierTypeChange: (value: string) => void;
  onNameChange: (value: string) => void;
  onInventoryItemChange: (value: string) => void;
  onOldInventoryItemChange: (value: string) => void;
  onNewInventoryItemChange: (value: string) => void;
  onQuantityDeltaChange: (value: number) => void;
  onPriceAdjustmentChange: (value: number) => void;
  onSave: () => void;
}

export function RecipeModifiersPanel({
  showModifiers,
  modifierDraft,
  inventoryItems,
  modifiersCount,
  isSavingModifier,
  onToggle,
  onModifierTypeChange,
  onNameChange,
  onInventoryItemChange,
  onOldInventoryItemChange,
  onNewInventoryItemChange,
  onQuantityDeltaChange,
  onPriceAdjustmentChange,
  onSave,
}: RecipeModifiersPanelProps) {
  const showAddRemoveIngredient =
    modifierDraft.type === 'add' || modifierDraft.type === 'remove';
  const showReplaceIngredients = modifierDraft.type === 'replace';

  return (
    <div className="rounded-xl border border-border bg-card shadow-sm">
      {/* Toggle header */}
      <button
        type="button"
        className="flex w-full items-center justify-between px-5 py-4 transition-colors hover:bg-muted/20"
        onClick={onToggle}
      >
        <span className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
          <Layers className="h-4 w-4" />
          Optional Add-ons
          <Badge variant="secondary" className="text-[10px]">
            {modifiersCount}
          </Badge>
          <span className="text-xs font-normal opacity-60">(advanced)</span>
        </span>
        {showModifiers ? (
          <ChevronUp className="h-4 w-4 text-muted-foreground" />
        ) : (
          <ChevronDown className="h-4 w-4 text-muted-foreground" />
        )}
      </button>

      {showModifiers && (
        <div className="space-y-4 border-t border-border px-5 pb-5 pt-5">
          <p className="text-xs text-muted-foreground">
            Configure add-ons like extra cheese or no onion that should affect inventory when selected.
          </p>

          {/* Name + Type */}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <FieldGroup label="Add-on Name" required>
              <Input
                className="h-9"
                placeholder="e.g. Extra Cheese"
                value={modifierDraft.name}
                onChange={(e) => onNameChange(e.target.value)}
              />
            </FieldGroup>

            <FieldGroup label="Type" required>
              <Select value={modifierDraft.type} onValueChange={onModifierTypeChange}>
                <SelectTrigger className="h-9">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(RECIPE_MODIFIER_TYPE_LABELS).map(([key, label]) => (
                    <SelectItem key={key} value={key}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FieldGroup>
          </div>

          {/* Add / Remove — single ingredient */}
          {showAddRemoveIngredient && (
            <FieldGroup label="Ingredient" required>
              <Select
                value={modifierDraft.inventoryItemId || 'none'}
                onValueChange={onInventoryItemChange}
              >
                <SelectTrigger className="h-9">
                  <SelectValue />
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
            </FieldGroup>
          )}

          {/* Replace — two ingredient pickers */}
          {showReplaceIngredients && (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <FieldGroup label="Replace this" required>
                <Select
                  value={modifierDraft.oldInventoryItemId || 'none'}
                  onValueChange={onOldInventoryItemChange}
                >
                  <SelectTrigger className="h-9">
                    <SelectValue />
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
              </FieldGroup>

              <FieldGroup label="With this" required>
                <Select
                  value={modifierDraft.newInventoryItemId || 'none'}
                  onValueChange={onNewInventoryItemChange}
                >
                  <SelectTrigger className="h-9">
                    <SelectValue />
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
              </FieldGroup>
            </div>
          )}

          {/* Quantity delta + Price adjustment */}
          <div className="grid grid-cols-2 gap-3">
            <FieldGroup label="Quantity Change" required>
              <Input
                className="h-9"
                type="number"
                value={modifierDraft.quantityDelta}
                onChange={(e) => onQuantityDeltaChange(Number(e.target.value) || 0)}
              />
            </FieldGroup>

            <FieldGroup label="Price Adjustment">
              <Input
                className="h-9"
                type="number"
                placeholder="0.00"
                value={modifierDraft.priceAdjustment}
                onChange={(e) => onPriceAdjustmentChange(Number(e.target.value) || 0)}
              />
            </FieldGroup>
          </div>

          <Button
            variant="secondary"
            onClick={onSave}
            disabled={isSavingModifier}
            size="sm"
          >
            {isSavingModifier ? (
              <ButtonLoadingContent label="Saving Add-on..." />
            ) : (
              'Save Add-on'
            )}
          </Button>
        </div>
      )}
    </div>
  );
}

// ─── Local helper ─────────────────────────────────────────────────────────────

function FieldGroup({
  label,
  required,
  children,
}: {
  label: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <label className="text-xs font-semibold text-muted-foreground">
        {label}
        {required && <span className="ml-0.5 text-destructive">*</span>}
      </label>
      {children}
    </div>
  );
}