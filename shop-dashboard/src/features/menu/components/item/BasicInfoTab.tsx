//A:\OrderSlice\project\shop-dashboard\src\features\menu\components\item\BasicInfoTab.tsx
'use client';

import { UseFormReturn } from 'react-hook-form';
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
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
import { MenuItemFormData } from '@/src/features/menu/schemas/itemSchemas';
import { Category } from '@/src/features/menu/types';
import { Star, TrendingUp, Sparkles } from 'lucide-react';
import { cn } from '@/lib/utils';

interface BasicInfoTabProps {
  form: UseFormReturn<MenuItemFormData>;
  categories: Category[];
}

type BadgeKey = 'isFeatured' | 'isBestseller' | 'isNew';

const BADGE_OPTIONS: {
  key: BadgeKey;
  label: string;
  description: string;
  icon: React.ReactNode;
}[] = [
  {
    key: 'isFeatured',
    label: 'Featured',
    description: 'Highlighted on the menu homepage',
    icon: <Star className="w-4 h-4" />,
  },
  {
    key: 'isBestseller',
    label: 'Bestseller',
    description: 'Your top-selling item',
    icon: <TrendingUp className="w-4 h-4" />,
  },
  {
    key: 'isNew',
    label: 'New',
    description: 'Recently added to the menu',
    icon: <Sparkles className="w-4 h-4" />,
  },
];

export function BasicInfoTab({ form, categories }: BasicInfoTabProps) {
  const { watch, setValue } = form;
  const isFeatured = watch('isFeatured');
  const isBestseller = watch('isBestseller');
  const isNew = watch('isNew');

  const activeBadge: BadgeKey | null = isFeatured
    ? 'isFeatured'
    : isBestseller
    ? 'isBestseller'
    : isNew
    ? 'isNew'
    : null;

  const handleBadgeSelect = (key: BadgeKey) => {
    const isAlreadySelected = activeBadge === key;
    setValue('isFeatured',   !isAlreadySelected && key === 'isFeatured');
    setValue('isBestseller', !isAlreadySelected && key === 'isBestseller');
    setValue('isNew',        !isAlreadySelected && key === 'isNew');
  };

  return (
    <div className="space-y-6">

      {/* ── Section: Identity ── */}
      <div className="space-y-4">
        <SectionHeading label="Item Identity" />

        {/* Category */}
        <FormField
          control={form.control}
          name="categoryId"
          render={({ field }) => (
            <FormItem>
              <FormLabel className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Category
              </FormLabel>
              <Select onValueChange={field.onChange} value={field.value}>
                <FormControl>
                  <SelectTrigger className="h-10 bg-muted/50 border-border focus:ring-1 focus:ring-primary">
                    <SelectValue placeholder="Select a category..." />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  {categories.map((cat) => (
                    <SelectItem key={cat.id} value={cat.id}>
                      {cat.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />

        {/* Name */}
        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <FormItem>
              <FormLabel className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Item Name <span className="text-destructive">*</span>
              </FormLabel>
              <FormControl>
                <Input
                  placeholder="e.g. Chicken Tikka Pizza"
                  className="h-10 bg-muted/50 border-border focus-visible:ring-1 focus-visible:ring-primary"
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        {/* Urdu Name & Spice Level */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField
            control={form.control}
            name="nameUr"
            render={({ field }) => (
              <FormItem>
                <FormLabel className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Urdu Name
                </FormLabel>
                <FormControl>
                  <Input
                    dir="rtl"
                    lang="ur"
                    placeholder="Enter the item's Urdu name (optional)"
                    className="h-10 bg-muted/50 border-border focus-visible:ring-1 focus-visible:ring-primary"
                    {...field}
                    value={field.value ?? ''}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="spiceLevel"
            render={({ field }) => (
              <FormItem>
                <FormLabel className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Spice Level (0–3)
                </FormLabel>
                <Select
                  onValueChange={(v) => field.onChange(Number(v))}
                  value={String(field.value ?? 0)}
                >
                  <FormControl>
                    <SelectTrigger className="h-10 bg-muted/50 border-border focus:ring-1 focus:ring-primary">
                      <SelectValue placeholder="None" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    <SelectItem value="0">0 — Not Spicy</SelectItem>
                    <SelectItem value="1">1 — Mild 🌶️</SelectItem>
                    <SelectItem value="2">2 — Medium 🌶️🌶️</SelectItem>
                    <SelectItem value="3">3 — Spicy 🌶️🌶️🌶️</SelectItem>
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        {/* Description */}
        <FormField
          control={form.control}
          name="description"
          render={({ field }) => (
            <FormItem>
              <FormLabel className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Description
              </FormLabel>
              <FormControl>
                <Textarea
                  placeholder="Briefly describe this item..."
                  className="resize-none bg-muted/50 border-border focus-visible:ring-1 focus-visible:ring-primary min-h-[80px]"
                  rows={3}
                  {...field}
                />
              </FormControl>
              <p className="text-[11px] text-muted-foreground mt-1">Optional - max 1000 chars</p>
              <FormMessage />
            </FormItem>
          )}
        />
      </div>

      {/* ── Section: Settings ──
          preparationTime lives HERE and only here.
          It was previously duplicated inside PricingVariantsTab — that copy has been removed.
      ── */}
      <div className="space-y-4">
        <SectionHeading label="Settings" />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField
            control={form.control}
            name="preparationTime"
            render={({ field }) => (
              <FormItem>
                <FormLabel className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Prep Time (mins)
                </FormLabel>
                <FormControl>
                  <Input
                    type="number"
                    min={1}
                    max={300}
                    className="h-10 bg-muted/50 border-border focus-visible:ring-1 focus-visible:ring-primary"
                    {...field}
                    onChange={(e) => field.onChange(parseInt(e.target.value) || 20)}
                  />
                </FormControl>
                <p className="text-[11px] text-muted-foreground mt-1">1–300 minutes</p>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="displayPriority"
            render={({ field }) => (
              <FormItem>
                <FormLabel className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Display Priority
                </FormLabel>
                <FormControl>
                  <Input
                    type="number"
                    className="h-10 bg-muted/50 border-border focus-visible:ring-1 focus-visible:ring-primary"
                    {...field}
                    onChange={(e) => field.onChange(parseInt(e.target.value) || 0)}
                  />
                </FormControl>
                <p className="text-[11px] text-muted-foreground mt-1">0 = default order</p>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        {/* Active Status */}
        <FormField
          control={form.control}
          name="isActive"
          render={({ field }) => (
            <FormItem className="flex items-center justify-between rounded-lg border border-border bg-muted/30 px-4 py-3">
              <div>
                <FormLabel className="text-sm font-medium leading-none">Active</FormLabel>
                <p className="text-[11px] text-muted-foreground mt-0.5">Visible to customers on the menu</p>
              </div>
              <FormControl>
                <Switch
                  checked={field.value}
                  onCheckedChange={field.onChange}
                  className="data-[state=checked]:bg-primary"
                />
              </FormControl>
            </FormItem>
          )}
        />
      </div>

      {/* ── Section: Badge ── */}
      <div className="space-y-3">
        <div>
          <SectionHeading label="Item Badge" />
          <p className="text-[11px] text-muted-foreground mt-0.5">
            Select one badge to highlight this item, or none at all.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {BADGE_OPTIONS.map(({ key, label, description, icon }) => {
            const selected = activeBadge === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => handleBadgeSelect(key)}
                className={cn(
                  'relative flex flex-col items-center gap-2 rounded-xl border-2 px-3 py-4 text-center transition-all duration-150 cursor-pointer',
                  'hover:border-primary/50 hover:bg-accent/50',
                  selected
                    ? 'border-primary bg-accent text-foreground shadow-sm'
                    : 'border-border bg-muted/30 text-muted-foreground'
                )}
              >
                <span className={cn(
                  'absolute top-2.5 right-2.5 w-2 h-2 rounded-full transition-all',
                  selected ? 'bg-primary' : 'bg-border'
                )} />
                <span className={cn(
                  'flex items-center justify-center w-8 h-8 rounded-lg transition-all',
                  selected ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'
                )}>
                  {icon}
                </span>
                <div>
                  <p className={cn('text-sm font-semibold leading-none', selected && 'text-foreground')}>
                    {label}
                  </p>
                  <p className="text-[10px] leading-snug mt-1 text-muted-foreground">{description}</p>
                </div>
              </button>
            );
          })}
        </div>

        {activeBadge && (
          <p className="text-[11px] text-primary font-medium flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-primary inline-block" />
            &quot;{BADGE_OPTIONS.find((b) => b.key === activeBadge)?.label}&quot; badge applied
          </p>
        )}
      </div>
    </div>
  );
}

function SectionHeading({ label }: { label: string }) {
  return (
    <div className="flex items-center gap-3">
      <span className="text-xs font-bold uppercase tracking-widest text-muted-foreground">{label}</span>
      <div className="flex-1 h-px bg-border" />
    </div>
  );
}
