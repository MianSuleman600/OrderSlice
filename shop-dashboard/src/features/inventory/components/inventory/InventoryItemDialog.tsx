'use client';

import { useEffect } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  INVENTORY_CATEGORY_LABELS,
  INVENTORY_UNIT_LABELS,
} from '@/src/features/inventory/utils/constants';
import {
  inventoryItemSchema,
  generateSKU,
  InventoryItemFormData,
  InventoryItemUpdateFormData,
} from '@/src/features/inventory/schemas/inventorySchemas';
import { InventoryItem } from '@/src/features/inventory/types';
import { ButtonLoadingContent } from '@/components/ui/loading';
import { Trash2, Copy, Check } from 'lucide-react';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import { useState, useCallback } from 'react';

// ─── Info Icon Tooltip ─────────────────────────────────────────────────────────
function FieldTooltip({ text }: { text: string }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        {/* ⓘ rendered as a styled inline element */}
        <span
          aria-label="More information"
          className="ml-1 inline-flex items-center justify-center w-4 h-4 rounded-full border border-muted-foreground/30 bg-muted text-muted-foreground cursor-help text-[10px] font-bold select-none hover:bg-muted-foreground/20 hover:border-muted-foreground/60 transition-colors leading-none"
        >
          ⓘ
        </span>
      </TooltipTrigger>
      <TooltipContent side="top" sideOffset={6} className="max-w-[240px] text-xs">
        <p>{text}</p>
      </TooltipContent>
    </Tooltip>
  );
}

// ─── Types ─────────────────────────────────────────────────────────────────────
interface InventoryItemDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  item: InventoryItem | null;
  isSubmitting: boolean;
  isDeleting?: boolean;
  onCreate: (data: InventoryItemFormData) => void;
  onUpdate: (id: string, data: InventoryItemUpdateFormData) => void;
  onDelete?: (id: string) => void;
}

type InventoryItemFormInput = z.input<typeof inventoryItemSchema>;
type InventoryItemFormOutput = z.output<typeof inventoryItemSchema>;

const DEFAULT_VALUES: InventoryItemFormInput = {
  sku: '',
  name: '',
  category: 'other',
  unit: 'pcs',
  currentStock: 0,
  reorderPoint: 0,
  parLevel: 0,
  costPerUnit: 0,
  supplierName: '',
  leadTimeDays: 0,
  notes: '',
  isActive: true,
};

// ─── Tooltip copy map ──────────────────────────────────────────────────────────
const FIELD_TIPS = {
  name: 'The display name of this ingredient or stock item. Be specific — e.g. "Fresh Mozzarella 250g" rather than just "Cheese".',
  sku: 'Stock Keeping Unit — a unique code auto-generated from the category. Use it for barcode scanning or supplier orders.',
  category: 'Group this item into a category so you can filter and report on related items together (e.g. Dairy, Dry Goods).',
  unit: 'The measurement unit used when recording stock quantities. Choose carefully — it cannot be changed after stock movements are recorded.',
  costPerUnit: 'The purchase cost per single unit (e.g. cost per kg, per litre, per piece). Used to estimate inventory value.',
  currentStock: 'How many units you have on hand right now. In create mode this sets the opening balance. Use Stock Adjustments to change it later.',
  reorderPoint: 'When stock falls to or below this number, a reorder alert fires. Set it high enough to cover your lead time.',
  parLevel: 'The ideal quantity to restock back up to when you reorder. Think of it as your "full tank" level.',
  supplierName: 'The vendor or distributor you buy this item from. Purely informational — helps staff know who to call.',
  leadTimeDays: 'How many calendar days it typically takes from placing an order to receiving the delivery. Used to plan reorder timing.',
  notes: 'Any internal notes: storage temperature, allergen info, supplier contact, certifications, or packing instructions.',
  isActive: 'Inactive items are hidden from ordering and usage screens but their history is kept. Deactivate instead of deleting whenever possible.',
} as const;

// ─── Main Component ────────────────────────────────────────────────────────────
export function InventoryItemDialog({
  open,
  onOpenChange,
  item,
  isSubmitting,
  isDeleting,
  onCreate,
  onUpdate,
  onDelete,
}: InventoryItemDialogProps) {
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [skuCopied, setSkuCopied] = useState(false);

  const form = useForm<InventoryItemFormInput, unknown, InventoryItemFormOutput>({
    resolver: zodResolver(inventoryItemSchema),
    defaultValues: DEFAULT_VALUES,
    mode: 'onChange',
  });

  const isEditMode = Boolean(item);

  // Auto-generate SKU when category changes (new items only)
  const watchedCategory = useWatch({ control: form.control, name: 'category' });
  useEffect(() => {
    if (isEditMode) return;
    const newSku = generateSKU(watchedCategory);
    form.setValue('sku', newSku, { shouldDirty: true, shouldValidate: true });
  }, [watchedCategory, isEditMode, form]);

  useEffect(() => {
    if (!open) {
      setShowDeleteConfirm(false);
      return;
    }
    if (item) {
      form.reset({
        sku: item.sku,
        name: item.name,
        category: item.category,
        unit: item.unit,
        currentStock: item.currentStock,
        reorderPoint: item.reorderPoint,
        parLevel: item.parLevel,
        costPerUnit: item.costPerUnit,
        supplierName: item.supplierName ?? '',
        leadTimeDays: item.leadTimeDays ?? 0,
        notes: item.notes ?? '',
        isActive: item.isActive,
      });
      return;
    }
    const sku = generateSKU('other');
    form.reset({ ...DEFAULT_VALUES, sku });
  }, [open, item, form]);

  const handleSubmit = (data: InventoryItemFormOutput) => {
    if (item) {
      onUpdate(item.id, data);
      return;
    }
    onCreate(data);
  };

  const handleCopySku = useCallback(async () => {
    const sku = form.getValues('sku');
    if (!sku) return;
    try {
      await navigator.clipboard.writeText(sku);
      setSkuCopied(true);
      setTimeout(() => setSkuCopied(false), 2000);
    } catch { /* ignore clipboard errors */ }
  }, [form]);

  const handleDelete = () => {
    if (!item || !onDelete) return;
    onDelete(item.id);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="
          flex max-h-[92dvh] flex-col overflow-hidden
          rounded-2xl sm:rounded-4xl
          border-border bg-card p-0
          w-[calc(100vw-24px)] sm:w-auto sm:max-w-2xl
          mx-auto
        "
      >
        {/* ── Header ── */}
        <DialogHeader className="relative shrink-0 border-b border-border/50 px-5 pb-4 pt-6 sm:px-8 sm:pb-5 sm:pt-8">
          <DialogTitle className="pr-10 text-xl font-black uppercase tracking-tighter sm:text-2xl">
            {isEditMode ? 'Update Stock Item' : 'New Inventory Item'}
          </DialogTitle>
          <DialogDescription className="text-xs font-medium sm:text-sm">
            {isEditMode
              ? 'Update ingredient metadata and replenishment settings. Stock quantity changes go through stock adjustments for a clean audit trail.'
              : 'Define ingredient parameters. SKU is auto-generated.'}
          </DialogDescription>
        </DialogHeader>

        {/* ── Scrollable body ── */}
        <div
          className="
            flex-1 overflow-y-auto
            [scrollbar-width:thin]
            [scrollbar-color:hsl(var(--border))_transparent]
            [&::-webkit-scrollbar]:w-1
            [&::-webkit-scrollbar-track]:bg-transparent
            [&::-webkit-scrollbar-thumb]:rounded-full
            [&::-webkit-scrollbar-thumb]:bg-border
            [&::-webkit-scrollbar-thumb:hover]:bg-muted-foreground/40
          "
        >
          <Form {...form}>
            <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-7 px-5 py-6 sm:space-y-8 sm:px-8 sm:py-7">

              {/* ── Identity & Classification ── */}
              <div className="space-y-4">
                <SectionHeader label="Identity & Classification" />

                {/* Name + SKU — stack on mobile, side-by-side on md+ */}
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <FormField
                    control={form.control}
                    name="name"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="ml-1 text-[10px] font-bold uppercase">
                          Item Name <span className="text-destructive">*</span>
                          <FieldTooltip text={FIELD_TIPS.name} />
                        </FormLabel>
                        <FormControl>
                          <Input
                            className="h-11 rounded-xl border-border bg-muted/40 font-bold"
                            placeholder="e.g. Fresh Mozzarella"
                            {...field}
                          />
                        </FormControl>
                        <FormMessage className="ml-1 text-[10px]" />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="sku"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="ml-1 text-[10px] font-bold uppercase">
                          SKU Code
                          <span className="ml-1.5 text-[9px] font-normal normal-case tracking-normal text-muted-foreground">
                            (auto-generated)
                          </span>
                          <FieldTooltip text={FIELD_TIPS.sku} />
                        </FormLabel>
                        <FormControl>
                          <div className="relative">
                            <Input
                              className="h-11 rounded-xl border-border bg-muted/60 font-mono text-xs uppercase cursor-default pr-9"
                              readOnly
                              tabIndex={-1}
                              {...field}
                            />
                            <button
                              type="button"
                              onClick={handleCopySku}
                              className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
                              title="Copy SKU"
                            >
                              {skuCopied
                                ? <Check className="w-3.5 h-3.5 text-emerald-500" />
                                : <Copy className="w-3.5 h-3.5" />}
                            </button>
                          </div>
                        </FormControl>
                        <FormMessage className="ml-1 text-[10px]" />
                      </FormItem>
                    )}
                  />
                </div>

                {/* Category / Unit / Cost — 2 cols on mobile, 3 on md+ */}
                <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
                  <FormField
                    control={form.control}
                    name="category"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="ml-1 text-[10px] font-bold uppercase">
                          Category <span className="text-destructive">*</span>
                          <FieldTooltip text={FIELD_TIPS.category} />
                        </FormLabel>
                        <Select onValueChange={field.onChange} value={field.value}>
                          <FormControl>
                            <SelectTrigger className="h-11 rounded-xl border-border bg-muted/40 font-bold">
                              <SelectValue />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent className="rounded-xl">
                            {Object.entries(INVENTORY_CATEGORY_LABELS).map(([k, v]) => (
                              <SelectItem key={k} value={k} className="text-xs font-bold uppercase">
                                {v}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage className="ml-1 text-[10px]" />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="unit"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="ml-1 text-[10px] font-bold uppercase">
                          Unit <span className="text-destructive">*</span>
                          <FieldTooltip text={FIELD_TIPS.unit} />
                        </FormLabel>
                        <Select onValueChange={field.onChange} value={field.value}>
                          <FormControl>
                            <SelectTrigger className="h-11 rounded-xl border-border bg-muted/40 font-bold">
                              <SelectValue />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent className="rounded-xl">
                            {Object.entries(INVENTORY_UNIT_LABELS).map(([k, v]) => (
                              <SelectItem key={k} value={k} className="text-xs font-bold uppercase">
                                {v}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage className="ml-1 text-[10px]" />
                      </FormItem>
                    )}
                  />

                  {/* Cost — full-width on mobile (span 2 cols), normal on md+ */}
                  <FormField
                    control={form.control}
                    name="costPerUnit"
                    render={({ field }) => (
                      <FormItem className="col-span-2 md:col-span-1">
                        <FormLabel className="ml-1 text-[10px] font-bold uppercase">
                          Base Cost
                          <FieldTooltip text={FIELD_TIPS.costPerUnit} />
                        </FormLabel>
                        <FormControl>
                          <Input
                            type="number"
                            min={0}
                            step="0.01"
                            placeholder="e.g. 250"
                            className="h-11 rounded-xl border-border bg-muted/40 font-bold"
                            value={field.value === 0 ? '' : field.value}
                            onChange={(e) =>
                              field.onChange(e.target.value === '' ? 0 : Number(e.target.value))
                            }
                          />
                        </FormControl>
                        <FormMessage className="ml-1 text-[10px]" />
                      </FormItem>
                    )}
                  />
                </div>
              </div>

              {/* ── Stock Controls ── */}
              <div className="space-y-4">
                <SectionHeader label="Stock Controls" />

                {/* 3 stock fields — always 3 cols (they're short labels) */}
                <div className="grid grid-cols-3 gap-3 sm:gap-4">
                  <FormField
                    control={form.control}
                    name="currentStock"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="ml-1 text-[10px] font-bold uppercase text-primary leading-tight">
                          {isEditMode ? 'Current Stock' : 'Initial Stock'}
                          <FieldTooltip text={FIELD_TIPS.currentStock} />
                        </FormLabel>
                        <FormControl>
                          <Input
                            type="number"
                            min={0}
                            step="0.001"
                            disabled={isEditMode}
                            placeholder="e.g. 50"
                            className={cn(
                              'h-11 rounded-xl font-black',
                              isEditMode
                                ? 'border-primary/20 bg-primary/5 text-primary cursor-not-allowed opacity-70'
                                : 'border-border bg-muted/40'
                            )}
                            value={isEditMode ? field.value : field.value === 0 ? '' : field.value}
                            onChange={(e) =>
                              field.onChange(e.target.value === '' ? 0 : Number(e.target.value))
                            }
                          />
                        </FormControl>
                        <FormMessage className="ml-1 text-[10px]" />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="reorderPoint"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="ml-1 text-[10px] font-bold uppercase leading-tight">
                          Min Level
                          <FieldTooltip text={FIELD_TIPS.reorderPoint} />
                        </FormLabel>
                        <FormControl>
                          <Input
                            type="number"
                            min={0}
                            step="0.001"
                            placeholder="e.g. 5"
                            className="h-11 rounded-xl border-border bg-muted/40 font-bold"
                            value={field.value === 0 ? '' : field.value}
                            onChange={(e) =>
                              field.onChange(e.target.value === '' ? 0 : Number(e.target.value))
                            }
                          />
                        </FormControl>
                        <FormMessage className="ml-1 text-[10px]" />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="parLevel"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="ml-1 text-[10px] font-bold uppercase leading-tight">
                          Par Level
                          <FieldTooltip text={FIELD_TIPS.parLevel} />
                        </FormLabel>
                        <FormControl>
                          <Input
                            type="number"
                            min={0}
                            step="0.001"
                            placeholder="e.g. 25"
                            className="h-11 rounded-xl border-border bg-muted/40 font-bold"
                            value={field.value === 0 ? '' : field.value}
                            onChange={(e) =>
                              field.onChange(e.target.value === '' ? 0 : Number(e.target.value))
                            }
                          />
                        </FormControl>
                        <FormMessage className="ml-1 text-[10px]" />
                      </FormItem>
                    )}
                  />
                </div>

                <p className="ml-1 text-[10px] leading-relaxed text-muted-foreground">
                  <span className="font-bold text-primary">Min Level</span> triggers a reorder alert.{' '}
                  <span className="font-bold">Par Level</span> is the target quantity to restock to.
                </p>

                {isEditMode && (
                  <p className="ml-1 rounded-xl border border-primary/15 bg-primary/5 px-3 py-2 text-[10px] font-medium leading-relaxed text-primary/90">
                    Stock quantity is locked in edit mode. Use the stock adjustment flow to increase,
                    reduce, or reconcile stock so every change is recorded in movement history.
                  </p>
                )}
              </div>

              {/* ── Supplier & Notes ── */}
              <div className="space-y-4">
                <SectionHeader label="Supplier & Notes" optional />

                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <FormField
                    control={form.control}
                    name="supplierName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="ml-1 text-[10px] font-bold uppercase">
                          Supplier Name
                          <OptionalTag />
                          <FieldTooltip text={FIELD_TIPS.supplierName} />
                        </FormLabel>
                        <FormControl>
                          <Input
                            className="h-11 rounded-xl border-border bg-muted/40 font-medium"
                            placeholder="e.g. City Milling Co."
                            {...field}
                            value={field.value ?? ''}
                          />
                        </FormControl>
                        <FormMessage className="ml-1 text-[10px]" />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="leadTimeDays"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="ml-1 text-[10px] font-bold uppercase">
                          Lead Time (Days)
                          <OptionalTag />
                          <FieldTooltip text={FIELD_TIPS.leadTimeDays} />
                        </FormLabel>
                        <FormControl>
                          <Input
                            type="number"
                            min={0}
                            max={365}
                            className="h-11 rounded-xl border-border bg-muted/40 font-medium"
                            placeholder="e.g. 3"
                            value={field.value === 0 ? '' : field.value ?? ''}
                            onChange={(e) =>
                              field.onChange(e.target.value === '' ? 0 : Number(e.target.value))
                            }
                          />
                        </FormControl>
                        <p className="ml-1 text-[10px] text-muted-foreground">
                          Days between ordering and receiving delivery
                        </p>
                        <FormMessage className="ml-1 text-[10px]" />
                      </FormItem>
                    )}
                  />
                </div>

                <FormField
                  control={form.control}
                  name="notes"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="ml-1 text-[10px] font-bold uppercase">
                        Internal Notes
                        <OptionalTag />
                        <FieldTooltip text={FIELD_TIPS.notes} />
                      </FormLabel>
                      <FormControl>
                        <Textarea
                          className="min-h-20 resize-none rounded-xl border-border bg-muted/40 text-sm font-medium"
                          placeholder="Storage instructions, certifications, supplier contact details..."
                          {...field}
                          value={field.value ?? ''}
                        />
                      </FormControl>
                      <FormMessage className="ml-1 text-[10px]" />
                    </FormItem>
                  )}
                />
              </div>

              {/* ── Footer ─────────────────────────────────────────────────────
                  MOBILE:  stacks into two rows
                    Row 1 → Active switch  (+ delete confirm when active)
                    Row 2 → Cancel | Submit  (full-width buttons)
                  DESKTOP: single row, space-between
              ──────────────────────────────────────────────────────────────── */}
              <DialogFooter className="flex flex-col gap-3 border-t border-border pt-5 sm:flex-row sm:items-center sm:justify-between">

                {/* Row 1 — Active switch + Delete */}
                <div className="flex items-center gap-3 flex-wrap">
                  <FormField
                    control={form.control}
                    name="isActive"
                    render={({ field }) => (
                      <FormItem>
                        <div className="flex items-center gap-2.5">
                          <FormControl>
                            <Switch checked={field.value} onCheckedChange={field.onChange} />
                          </FormControl>
                          <FormLabel className="cursor-pointer text-[10px] font-black uppercase tracking-tighter text-muted-foreground">
                            Active Item
                          </FormLabel>
                          <FieldTooltip text={FIELD_TIPS.isActive} />
                        </div>
                      </FormItem>
                    )}
                  />

                  {/* Delete — edit mode only */}
                  {isEditMode && onDelete && (
                    showDeleteConfirm ? (
                      <div className="flex items-center gap-1.5 animate-in fade-in slide-in-from-left-2">
                        <span className="text-[10px] font-bold text-destructive whitespace-nowrap">
                          Are you sure?
                        </span>
                        <Button
                          type="button"
                          variant="destructive"
                          size="sm"
                          disabled={isDeleting}
                          onClick={handleDelete}
                          className="h-7 rounded-lg text-[10px] font-black uppercase px-3"
                        >
                          {isDeleting ? 'Removing...' : 'Yes, Delete'}
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => setShowDeleteConfirm(false)}
                          className="h-7 rounded-lg text-[10px] font-bold uppercase px-2"
                        >
                          No
                        </Button>
                      </div>
                    ) : (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setShowDeleteConfirm(true)}
                        className="h-8 rounded-lg text-destructive/60 hover:text-destructive hover:bg-destructive/10 text-[10px] font-bold uppercase gap-1.5"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Delete
                      </Button>
                    )
                  )}
                </div>

                {/* Row 2 — Cancel + Submit
                    On mobile: both buttons are full-width (flex-1).
                    On sm+:    auto-sized, grouped to the right.
                */}
                <div className="flex gap-3 w-full sm:w-auto">
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => onOpenChange(false)}
                    className="flex-1 sm:flex-none rounded-xl text-[11px] font-bold uppercase"
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    disabled={isSubmitting}
                    className="flex-1 sm:flex-none rounded-xl bg-primary px-6 sm:px-10 text-[11px] font-black uppercase tracking-widest shadow-lg shadow-primary/20"
                  >
                    {isSubmitting ? (
                      <ButtonLoadingContent label="Saving..." />
                    ) : isEditMode ? (
                      'Update Entry'
                    ) : (
                      'Create Entry'
                    )}
                  </Button>
                </div>
              </DialogFooter>

            </form>
          </Form>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ─── Helpers ───────────────────────────────────────────────────────────────────
function SectionHeader({ label, optional }: { label: string; optional?: boolean }) {
  return (
    <h4 className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-primary">
      <span className="h-px w-4 bg-primary/20" />
      {label}
      {optional && <OptionalTag />}
    </h4>
  );
}

function OptionalTag() {
  return (
    <span className="ml-1.5 text-[9px] font-normal normal-case tracking-normal text-muted-foreground">
      (optional)
    </span>
  );
}