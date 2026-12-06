'use client';

import { UseFormReturn, useFieldArray } from 'react-hook-form';
import { MenuItemFormData } from '@/src/features/menu/schemas/itemSchemas';
import {
  FormField,
  FormItem,
  FormLabel,
  FormControl,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { getCategoryConfig, CategoryConfig } from '@/src/features/menu/utils/categoryUtils';
import {
  DollarSign,
  Package,
  Tag,
  Trash2,
  ChevronRight,
  Percent,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useEffect, useState } from 'react';

interface PricingVariantsTabProps {
  form: UseFormReturn<MenuItemFormData>;
  categoryName: string;
}

export function PricingVariantsTab({ form, categoryName }: PricingVariantsTabProps) {
  const config: CategoryConfig = getCategoryConfig(categoryName);
  const hasVariants = form.watch('hasVariants');
  const variants = form.watch('variants') || [];
  const [customSizeName, setCustomSizeName] = useState('');
  const [showCustomInput, setShowCustomInput] = useState(false);

  const { remove } = useFieldArray({ control: form.control, name: 'variants' });

  const addVariant = (sizeName: string) => {
    if (!sizeName.trim()) return;
    const existing = variants.map((v) => v.sizeName);
    if (existing.includes(sizeName)) return;
    const current = form.getValues('variants') || [];
    form.setValue(
      'variants',
      [...current, { sizeName, sellingPrice: 0, originalPrice: undefined, isAvailable: true }],
      { shouldDirty: true },
    );
  };

  const addCustom = () => {
    if (!customSizeName.trim()) return;
    addVariant(customSizeName.trim());
    setCustomSizeName('');
    setShowCustomInput(false);
  };

  const getDiscount = (index: number): number | null => {
    const orig = form.watch(`variants.${index}.originalPrice`);
    const sell = form.watch(`variants.${index}.sellingPrice`);
    if (!orig || !sell || orig <= sell) return null;
    return Math.round(((orig - sell) / orig) * 100);
  };

  const isPriceSet = (index: number) =>
    (form.watch(`variants.${index}.sellingPrice`) ?? 0) > 0;

  const chipRow = (
    <div className="flex flex-wrap gap-2">
      {config.presetSizes.map((size) => {
        const already = variants.some((v) => v.sizeName === size);
        return (
          <button
            key={size}
            type="button"
            disabled={already}
            onClick={() => addVariant(size)}
            className={cn(
              'px-3 py-1.5 rounded-lg text-xs font-bold border transition-all',
              already
                ? 'bg-primary/10 border-primary/30 text-primary cursor-default'
                : 'bg-muted border-border text-muted-foreground hover:border-primary hover:text-primary',
            )}
          >
            {already ? '✓ ' : '+ '}
            {size}
          </button>
        );
      })}

      {showCustomInput ? (
        <div className="flex items-center gap-1">
          <input
            autoFocus
            value={customSizeName}
            onChange={(e) => setCustomSizeName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                addCustom();
              }
              if (e.key === 'Escape') setShowCustomInput(false);
            }}
            placeholder="e.g. 2L"
            className="w-24 px-2 py-1 text-xs rounded-lg border border-primary bg-background text-foreground outline-none"
          />
          <button
            type="button"
            onClick={addCustom}
            className="px-2 py-1 text-xs rounded-lg bg-primary text-primary-foreground font-bold"
          >
            Add
          </button>
          <button
            type="button"
            onClick={() => {
              setShowCustomInput(false);
              setCustomSizeName('');
            }}
            className="px-2 py-1 text-xs rounded-lg border border-border text-muted-foreground hover:text-foreground"
          >
            Cancel
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setShowCustomInput(true)}
          className="px-3 py-1.5 rounded-lg text-xs font-bold border border-dashed border-border text-muted-foreground hover:border-primary hover:text-primary transition-all"
        >
          + Custom
        </button>
      )}
    </div>
  );

  if (!config.supportsVariants) {
    return (
      <div className="space-y-5">
        <SectionHeader icon={<DollarSign className="w-4 h-4" />} title="Pricing" />

        <div className="flex items-start gap-3 px-4 py-3 rounded-xl bg-muted border border-border text-xs text-muted-foreground">
          <Tag className="w-3.5 h-3.5 mt-0.5 shrink-0 text-primary" />
          <span>{config.variantHint}</span>
        </div>

        <SinglePriceRow form={form} />

        <SectionHeader icon={<Package className="w-4 h-4" />} title="Inventory" />
        <InventorySection form={form} />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <SectionHeader icon={<DollarSign className="w-4 h-4" />} title="Pricing Mode" />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <ModeCard
          active={!hasVariants}
          icon={<DollarSign className="w-4 h-4" />}
          title="Single Price"
          description="One price for this item"
          onClick={() => {
            form.setValue('hasVariants', false, { shouldDirty: true });
            form.setValue('variants', [], { shouldDirty: true });
          }}
        />
        <ModeCard
          active={hasVariants}
          icon={<Package className="w-4 h-4" />}
          title={
            config.type === 'wings'
              ? 'Piece Counts'
              : config.type === 'drinks'
                ? 'Volumes'
                : 'Size Variants'
          }
          description={
            config.type === 'wings'
              ? 'Price per piece count'
              : config.type === 'drinks'
                ? 'Price per volume'
                : 'Price per size'
          }
          onClick={() => form.setValue('hasVariants', true, { shouldDirty: true })}
        />
      </div>

      <div className="flex items-start gap-3 px-4 py-3 rounded-xl bg-muted border border-border text-xs text-muted-foreground">
        <Tag className="w-3.5 h-3.5 mt-0.5 shrink-0 text-primary" />
        <span>{config.variantHint}</span>
      </div>

      {!hasVariants && <SinglePriceRow form={form} />}

      {hasVariants && (
        <div className="space-y-4">
          <SectionHeader
            icon={<Tag className="w-4 h-4" />}
            title={
              config.type === 'wings'
                ? 'Piece Count Options'
                : config.type === 'drinks'
                  ? 'Volume Options'
                  : 'Size Options'
            }
          />

          {chipRow}

          {variants.length === 0 && (
            <p className="text-xs text-muted-foreground italic text-center py-4 border border-dashed border-border rounded-xl">
              Select {config.sizeLabel.toLowerCase()} options above to get started
            </p>
          )}

          <div className="space-y-3">
            {variants.map((_, index) => (
              <VariantRow
                key={index}
                index={index}
                form={form}
                sizeLabel={config.sizeLabel}
                discount={getDiscount(index)}
                isSet={isPriceSet(index)}
                onRemove={() => remove(index)}
              />
            ))}
          </div>

          {form.formState.errors.variants && !Array.isArray(form.formState.errors.variants) && (
            <p className="text-xs text-destructive">
              {(form.formState.errors.variants as { message?: string }).message}
            </p>
          )}
        </div>
      )}

      <SectionHeader icon={<Package className="w-4 h-4" />} title="Inventory" />
      <InventorySection form={form} />
    </div>
  );
}

function SectionHeader({ icon, title }: { icon: React.ReactNode; title: string }) {
  return (
    <div className="flex items-center gap-2 pt-1">
      <span className="text-primary">{icon}</span>
      <h3 className="text-xs font-bold uppercase tracking-widest text-muted-foreground">{title}</h3>
      <div className="flex-1 h-px bg-border ml-1" />
    </div>
  );
}

function ModeCard({
  active,
  icon,
  title,
  description,
  onClick,
}: {
  active: boolean;
  icon: React.ReactNode;
  title: string;
  description: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'flex flex-col items-start gap-2 p-4 rounded-xl border text-left transition-all duration-150',
        active
          ? 'bg-primary/8 border-primary ring-1 ring-primary/20'
          : 'bg-card border-border hover:border-primary/40',
      )}
    >
      <div className={cn('p-2 rounded-lg', active ? 'bg-primary/15 text-primary' : 'bg-muted text-muted-foreground')}>
        {icon}
      </div>
      <div>
        <p className={cn('text-xs font-bold', active ? 'text-primary' : 'text-foreground')}>{title}</p>
        <p className="text-[10px] text-muted-foreground mt-0.5">{description}</p>
      </div>
      {active && <ChevronRight className="w-3.5 h-3.5 text-primary self-end mt-auto" />}
    </button>
  );
}

function SinglePriceRow({
  form,
}: {
  form: UseFormReturn<MenuItemFormData>;
}) {
  const orig = form.watch('originalBasePrice');
  const sell = form.watch('basePrice');
  const discount =
    orig && sell && orig > sell
      ? Math.round(((orig - sell) / orig) * 100)
      : null;

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <FormField
          control={form.control}
          name="originalBasePrice"
          render={({ field }) => (
            <FormItem>
              <FormLabel className="text-xs text-muted-foreground">
                Original Price
                <span className="ml-1 text-[10px] opacity-60">(optional — shows discount)</span>
              </FormLabel>
              <FormControl>
                <div className="relative w-full">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground font-semibold">
                    Rs.
                  </span>
                  <Input
                    type="number"
                    min={0}
                    placeholder="e.g. 1200"
                    className="pl-9 text-sm bg-muted/40"
                    value={field.value ?? ''}
                    onChange={(e) =>
                      field.onChange(e.target.value === '' ? undefined : Number(e.target.value))
                    }
                  />
                </div>
              </FormControl>
              <FormMessage className="text-[11px]" />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="basePrice"
          render={({ field }) => (
            <FormItem>
              <FormLabel className="text-xs text-foreground font-semibold">
                Your Price <span className="text-destructive">*</span>
              </FormLabel>
              <FormControl>
                <div className="relative w-full">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground font-semibold">
                    Rs.
                  </span>
                  <Input
                    type="number"
                    min={1}
                    placeholder="e.g. 999"
                    className="pl-9 text-sm font-semibold bg-muted/40"
                    value={field.value === 0 || field.value === undefined ? '' : field.value}
                    onChange={(e) =>
                      field.onChange(e.target.value === '' ? 0 : Number(e.target.value))
                    }
                  />
                </div>
              </FormControl>
              <FormMessage className="text-[11px]" />
            </FormItem>
          )}
        />
      </div>

      {discount !== null && (
        <p className="text-[11px] text-destructive font-semibold flex items-center gap-1.5">
          <Percent className="w-3 h-3" />
          {discount}% discount will be displayed to customers
        </p>
      )}

      {sell !== undefined && sell > 0 && (
        <div className="rounded-xl border border-primary/20 bg-primary/5 px-4 py-3 text-[11px] text-primary">
          Customer price: Rs. {sell}
        </div>
      )}
    </div>
  );
}

function VariantRow({
  index,
  form,
  sizeLabel,
  discount,
  isSet,
  onRemove,
}: {
  index: number;
  form: UseFormReturn<MenuItemFormData>;
  sizeLabel: string;
  discount: number | null;
  isSet: boolean;
  onRemove: () => void;
}) {
  const sizeName = form.watch(`variants.${index}.sizeName`);
  const isAvailable = form.watch(`variants.${index}.isAvailable`);
  const managerPrice = form.watch(`variants.${index}.sellingPrice`) ?? 0;
  const variantErrors = form.formState.errors.variants;
  const errors = Array.isArray(variantErrors) ? variantErrors[index] : undefined;

  return (
    <div
      className={cn(
        'rounded-xl border p-3 space-y-3 transition-colors',
        isAvailable ? 'bg-card border-border' : 'bg-muted/50 border-border opacity-60',
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="px-2.5 py-1 rounded-lg bg-primary/10 text-primary text-[11px] font-black uppercase border border-primary/20 shrink-0">
            {sizeName}
          </span>
          <span className="text-[10px] text-muted-foreground">{sizeLabel}</span>
          {discount !== null && (
            <span className="flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-destructive/10 border border-destructive/20 text-destructive text-[10px] font-bold">
              <Percent className="w-2.5 h-2.5" />
              {discount}% OFF
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="flex items-center gap-1.5">
            <span className="text-[10px] text-muted-foreground">Available</span>
            <FormField
              control={form.control}
              name={`variants.${index}.isAvailable`}
              render={({ field }) => (
                <Switch
                  checked={!!field.value}
                  onCheckedChange={field.onChange}
                  className="scale-75"
                />
              )}
            />
          </div>
          <button
            type="button"
            onClick={onRemove}
            className="w-7 h-7 flex items-center justify-center rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <FormField
          control={form.control}
          name={`variants.${index}.originalPrice`}
          render={({ field }) => (
            <FormItem>
              <FormLabel className="text-[10px] text-muted-foreground">
                Original Price
                <span className="ml-1 text-[9px] opacity-60">(optional — for discount)</span>
              </FormLabel>
              <FormControl>
                <div className="relative">
                  <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[10px] text-muted-foreground font-semibold">
                    Rs.
                  </span>
                  <Input
                    type="number"
                    min={0}
                    placeholder="e.g. 1200"
                    className="pl-8 text-xs bg-muted/40"
                    value={field.value ?? ''}
                    onChange={(e) =>
                      field.onChange(e.target.value === '' ? undefined : Number(e.target.value))
                    }
                  />
                </div>
              </FormControl>
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name={`variants.${index}.sellingPrice`}
          render={({ field }) => (
            <FormItem>
              <FormLabel className="text-[10px] text-foreground font-semibold">
                Your Price <span className="text-destructive">*</span>
              </FormLabel>
              <FormControl>
                <div className="relative">
                  <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[10px] text-muted-foreground font-semibold">
                    Rs.
                  </span>
                  {/* ✅ FIX: Show empty when 0 so user can type fresh */}
                  <Input
                    type="number"
                    min={1}
                    placeholder="e.g. 999"
                    className={cn(
                      'pl-8 text-xs font-semibold',
                      isSet ? 'bg-primary/5 border-primary/30 text-primary' : 'bg-muted/40',
                    )}
                    value={field.value === 0 || field.value === undefined ? '' : field.value}
                    onChange={(e) => field.onChange(e.target.value === '' ? 0 : Number(e.target.value))}
                  />
                </div>
              </FormControl>
              {errors?.sellingPrice && (
                <p className="text-[10px] text-destructive">{errors.sellingPrice.message}</p>
              )}
            </FormItem>
          )}
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <FormField
          control={form.control}
          name={`variants.${index}.servesPeople`}
          render={({ field }) => (
            <FormItem>
              <FormLabel className="text-[10px] text-muted-foreground">
                Serves People (optional)
              </FormLabel>
              <FormControl>
                <Input
                  type="number"
                  min={1}
                  max={20}
                  placeholder="e.g. 2"
                  className="text-xs bg-muted/40"
                  value={field.value ?? ''}
                  onChange={(e) =>
                    field.onChange(e.target.value === '' ? undefined : Number(e.target.value))
                  }
                />
              </FormControl>
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name={`variants.${index}.slices`}
          render={({ field }) => (
            <FormItem>
              <FormLabel className="text-[10px] text-muted-foreground">
                Slices (optional)
              </FormLabel>
              <FormControl>
                <Input
                  type="number"
                  min={1}
                  max={32}
                  placeholder="e.g. 6"
                  className="text-xs bg-muted/40"
                  value={field.value ?? ''}
                  onChange={(e) =>
                    field.onChange(e.target.value === '' ? undefined : Number(e.target.value))
                  }
                />
              </FormControl>
            </FormItem>
          )}
        />
      </div>

      {managerPrice > 0 && (
        <div className="rounded-lg border border-primary/20 bg-primary/5 px-3 py-2 text-[10px] font-medium text-primary">
          Customer price: Rs. {managerPrice}
        </div>
      )}
    </div>
  );
}

function InventorySection({ form }: { form: UseFormReturn<MenuItemFormData> }) {
  const trackInventory = form.watch('trackInventory');

  useEffect(() => {
    if (trackInventory) {
      form.setValue('inventoryTrackingMode', 'recipe', { shouldDirty: true, shouldValidate: true });
      form.setValue('inventoryItemId', '', { shouldDirty: true, shouldValidate: true });
    } else {
      form.setValue('inventoryTrackingMode', 'manual', { shouldDirty: true, shouldValidate: true });
      form.setValue('inventoryItemId', '', { shouldDirty: true, shouldValidate: true });
    }
  }, [trackInventory, form]);

  return (
    <div className="space-y-3">
      <FormField
        control={form.control}
        name="trackInventory"
        render={({ field }) => (
          <FormItem>
            <div className="flex items-center justify-between px-4 py-3 rounded-xl bg-muted border border-border">
              <div>
                <FormLabel className="text-xs font-semibold text-foreground cursor-pointer">
                  Track Inventory
                </FormLabel>
                <p className="text-[10px] text-muted-foreground mt-0.5">
                  Stock is automatically deducted based on recipe ingredients
                </p>
              </div>
              <FormControl>
                <Switch checked={!!field.value} onCheckedChange={field.onChange} />
              </FormControl>
            </div>
          </FormItem>
        )}
      />

      {trackInventory && (
        <div className="flex items-start gap-2 rounded-lg border border-primary/20 bg-primary/5 px-3 py-2.5">
          <Package className="w-3.5 h-3.5 mt-0.5 shrink-0 text-primary" />
          <p className="text-[11px] text-primary leading-relaxed">
            <span className="font-semibold">Recipe mode active</span> — stock deducts automatically
            per ingredient when an order is placed. Configure ingredients in the{' '}
            <span className="font-semibold">Recipe</span> tab.
          </p>
        </div>
      )}
    </div>
  );
}
