'use client';

import { useEffect, useMemo } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  stockAdjustmentSchema,
  StockAdjustmentFormData,
} from '@/src/features/inventory/schemas/inventorySchemas';
import { InventoryItem, InventoryMovementType } from '@/src/features/inventory/types';
import { INVENTORY_MOVEMENT_LABELS } from '@/src/features/inventory/utils/constants';
import { Calculator, ArrowRightIcon, TrendingUp, TrendingDown } from 'lucide-react';
import { cn } from '@/lib/utils';
import { ButtonLoadingContent } from '@/components/ui/loading';


const OUTBOUND_TYPES = new Set<InventoryMovementType>([
  'consumption',
  'waste',
  'transfer_out',
]);

const getStockDelta = (type: InventoryMovementType, quantity: number): number => {
  // The schema requires a positive quantity for every movement type, so the
  // sign is derived purely from the movement type (never from a negative input).
  // `adjustment` is treated as inbound here to match the backend / optimistic
  // update in useInventory; use waste / transfer_out to decrease stock.
  if (OUTBOUND_TYPES.has(type)) return -Math.abs(quantity);
  return Math.abs(quantity);
};

interface StockAdjustmentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  item: InventoryItem | null;
  isSubmitting: boolean;
  onSubmit: (itemId: string, data: StockAdjustmentFormData) => void;
}

export function StockAdjustmentDialog({
  open,
  onOpenChange,
  item,
  isSubmitting,
  onSubmit,
}: StockAdjustmentDialogProps) {
  const form = useForm<StockAdjustmentFormData>({
    resolver: zodResolver(stockAdjustmentSchema),
    defaultValues: { type: 'adjustment', quantity: 0, notes: '' },
  });

  useEffect(() => {
    if (!open) return;
    form.reset({ type: 'adjustment', quantity: 0, notes: '' });
  }, [open, form]);

  const [watchedType, watchedQuantity] = useWatch({
    control: form.control,
    name: ['type', 'quantity'],
  });
  const type = (watchedType ?? 'adjustment') as InventoryMovementType;
  const quantity = Number(watchedQuantity ?? 0);

  const delta = getStockDelta(type, quantity);

  const projectedStock = useMemo(() => {
    if (!item) return 0;
    return Math.max(0, Number((item.currentStock + delta).toFixed(3)));
  }, [item, delta]);

  const isAdding = delta > 0;
  const isRemoving = delta < 0;
  const isAdjustmentType = type === 'adjustment';

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {/*
        FIX: DialogContent is a flex column with overflow-hidden.
        The scrollable region is only the inner div, so the scrollbar
        stays fully inside the modal card â€” it never bleeds outside.
      */}
      <DialogContent
        showCloseButton={false}
        className="sm:max-w-md rounded-3xl p-0 flex flex-col max-h-[90vh] overflow-hidden border-border bg-card"
      >
        {/* â”€â”€ HEADER (pinned) â”€â”€ */}
        <DialogHeader className="px-6 pt-6 pb-5 border-b border-border/50 shrink-0 relative">
         

          <DialogTitle className="text-xl font-black uppercase tracking-tight pr-10">
            Adjust Stock
          </DialogTitle>
          <DialogDescription className="font-medium text-muted-foreground">
            Updating stock for{' '}
            <span className="text-foreground font-bold">{item?.name ?? 'â€”'}</span>
            <span className="ml-2 font-mono text-[10px] text-muted-foreground/70">
              {item?.sku}
            </span>
          </DialogDescription>
        </DialogHeader>

        {/* â”€â”€ SCROLLABLE BODY â”€â”€ */}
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
            <form
              onSubmit={form.handleSubmit((data) => {
                if (!item?.id) return;
                onSubmit(item.id, data);
              })}
              className="px-6 py-5 space-y-5"
            >
              {/* Movement Type */}
              <FormField
                control={form.control}
                name="type"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-[10px] font-black uppercase text-muted-foreground ml-1">
                      Movement Type
                    </FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger className="h-11 rounded-xl bg-muted/40 border-border font-bold text-sm">
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent className="rounded-xl">
                        {Object.entries(INVENTORY_MOVEMENT_LABELS).map(([opt, label]) => (
                          <SelectItem
                            key={opt}
                            value={opt as InventoryMovementType}
                            className="text-xs font-bold uppercase"
                          >
                            {label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage className="text-[10px] ml-1" />
                  </FormItem>
                )}
              />

              {/* Contextual hint for adjustment type */}
              {isAdjustmentType && (
                <p className="text-[10px] bg-primary/5 border border-primary/10 rounded-lg px-3 py-2 text-primary/80 font-medium leading-relaxed">
                  Adjustments follow the backend rules. Use a <strong>positive number</strong> here, and choose a movement type like <strong>waste</strong> or <strong>transfer out</strong> when stock should decrease.
                </p>
              )}

              {/* Qty + Cost â€” uniform 2-col grid, both h-11 */}
              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="quantity"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-[10px] font-black uppercase text-muted-foreground ml-1">
                        Qty ({item?.unit ?? 'â€”'})
                      </FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          step="0.001"
                          min={0}
                          className="h-11 rounded-xl bg-muted/40 border-border font-bold"
                          {...field}
                          onChange={(e) => {
                            const parsed = Number(e.target.value);
                            field.onChange(Number.isFinite(parsed) ? parsed : 0);
                          }}
                        />
                      </FormControl>
                      <FormMessage className="text-[10px] ml-1" />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="unitCost"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-[10px] font-black uppercase text-muted-foreground ml-1">
                        Cost
                        <span className="ml-1 text-[9px] font-normal normal-case text-muted-foreground">
                          (optional)
                        </span>
                      </FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          step="0.01"
                          min={0}
                          placeholder="0.00"
                          className="h-11 rounded-xl bg-muted/40 border-border font-bold"
                          {...field}
                          value={field.value ?? ''}
                          onChange={(e) =>
                            field.onChange(
                              e.target.value === '' ? undefined : Number(e.target.value),
                            )
                          }
                        />
                      </FormControl>
                      <FormMessage className="text-[10px] ml-1" />
                    </FormItem>
                  )}
                />
              </div>

              {/* Reason */}
              <FormField
                control={form.control}
                name="notes"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-[10px] font-black uppercase text-muted-foreground ml-1">
                      Reason
                      <span className="ml-1 text-[9px] font-normal normal-case text-muted-foreground">
                        (optional but recommended)
                      </span>
                    </FormLabel>
                    <FormControl>
                      <Input
                        className="h-11 rounded-xl bg-muted/40 border-border font-medium text-sm"
                        placeholder="e.g. Weekly supplier delivery / damaged bag"
                        {...field}
                        value={field.value ?? ''}
                      />
                    </FormControl>
                    <FormMessage className="text-[10px] ml-1" />
                  </FormItem>
                )}
              />

              {/* â”€â”€â”€ Projection Card â”€â”€â”€ */}
              <div
                className={cn(
                  'rounded-2xl p-4 flex items-center justify-between border transition-colors',
                  isAdding
                    ? 'bg-emerald-500/5 border-emerald-500/15'
                    : isRemoving
                    ? 'bg-destructive/5 border-destructive/15'
                    : 'bg-primary/5 border-primary/10',
                )}
              >
                <div className="space-y-0.5">
                  <p className="text-[9px] font-black uppercase tracking-widest text-muted-foreground">
                    Projected Balance
                  </p>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-muted-foreground line-through decoration-muted-foreground/40">
                      {item?.currentStock ?? 0}
                    </span>
                    <ArrowRightIcon className="w-3 h-3 text-muted-foreground" />
                    <span
                      className={cn(
                        'text-lg font-black',
                        isAdding
                          ? 'text-emerald-500'
                          : isRemoving
                          ? 'text-destructive'
                          : 'text-primary',
                      )}
                    >
                      {projectedStock}{' '}
                      <span className="text-[10px] uppercase">{item?.unit}</span>
                    </span>
                    {delta !== 0 && (
                      <span
                        className={cn(
                          'text-[10px] font-black',
                          isAdding ? 'text-emerald-500' : 'text-destructive',
                        )}
                      >
                        ({isAdding ? '+' : ''}{delta.toFixed(3)})
                      </span>
                    )}
                  </div>
                </div>
                {isAdding ? (
                  <TrendingUp className="w-6 h-6 text-emerald-500/30" />
                ) : isRemoving ? (
                  <TrendingDown className="w-6 h-6 text-destructive/30" />
                ) : (
                  <Calculator className="w-6 h-6 text-primary/20" />
                )}
              </div>

              <DialogFooter className="gap-2 pt-2">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => onOpenChange(false)}
                  className="rounded-xl font-bold uppercase text-[11px]"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={isSubmitting || delta === 0}
                  className="rounded-xl bg-primary px-8 font-black uppercase text-[11px] tracking-widest shadow-lg shadow-primary/20"
                >
                  {isSubmitting ? <ButtonLoadingContent label="Posting..." /> : 'Post Adjustment'}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </div>
      </DialogContent>
    </Dialog>
  );
}

