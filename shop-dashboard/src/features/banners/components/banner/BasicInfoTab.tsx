'use client';

import type { ImageUploadState } from '@/src/lib/media/useImageUpload';

import { UseFormReturn, useWatch } from 'react-hook-form';
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { BannerFormData } from '@/src/features/banners/schemas/bannerSchema';
import { Category, MenuItem } from '@/src/features/menu/types';
import { BannerImageUpload } from '../shared/BannerImageUpload';
import { LINK_TYPES, PRIORITY_OPTIONS } from '@/src/features/banners/utils/constants';
import { useMenuItems } from '@/src/features/menu/hooks/useMenuItems';
import { useCategories } from '@/src/features/menu/hooks/useCategories';
import { cn } from '@/lib/utils';
import { Star, MousePointer2 } from 'lucide-react';

interface BasicInfoTabProps {
  form: UseFormReturn<BannerFormData>;
  imageUpload: ImageUploadState;
  disabled?: boolean;
  isLimitReached: boolean;
}

export function BasicInfoTab({ form, imageUpload, disabled, isLimitReached }: BasicInfoTabProps) {
  const { items } = useMenuItems();
  const { categories } = useCategories();
  const linkType = useWatch({ control: form.control, name: 'linkType' }) ?? 'none';
  const titleValue = useWatch({ control: form.control, name: 'title' }) ?? '';

  return (
    <div className="space-y-6 sm:space-y-8 animate-in fade-in slide-in-from-right-4 duration-300">
      <FormField
        control={form.control}
        name="imageUrl"
        render={({ field }) => (
          <FormItem className="space-y-3">
            <FormLabel className="text-[10px] font-black uppercase tracking-widest text-foreground/70 flex items-center gap-2">
              Banner Creative <span className="text-destructive">*</span>
            </FormLabel>
            <FormControl>
              <div className="rounded-3xl overflow-hidden border-2 border-dashed border-border bg-muted/30 hover:border-primary/50 transition-colors">
                <BannerImageUpload
                  value={field.value}
                  onChange={url => {
                  form.setValue('imageAssetId', null, { shouldDirty: true });
                  field.onChange(url);
                }}
                  state={imageUpload}
                disabled={disabled}
                />
              </div>
            </FormControl>
            <FormMessage className="text-[10px]" />
          </FormItem>
        )}
      />

      <div className="grid gap-4 p-4 sm:p-5 rounded-3xl border border-border bg-tertiary/20">
        <FormField
          control={form.control}
          name="title"
          render={({ field }) => (
            <FormItem>
              <div className="flex justify-between items-center mb-1">
                <FormLabel className="font-black text-[11px] uppercase tracking-wider text-foreground">Headline</FormLabel>
                <span className="text-[9px] font-mono text-muted-foreground">{titleValue.length}/100</span>
              </div>
              <FormControl>
                <Input placeholder="e.g. Weekend Special" className="h-12 bg-background rounded-xl border-border focus:ring-primary/20 text-foreground" {...field} />
              </FormControl>
              <FormMessage className="text-[10px]" />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="subtitle"
          render={({ field }) => (
            <FormItem>
              <FormLabel className="font-black text-[11px] uppercase tracking-wider text-muted-foreground">Description</FormLabel>
              <FormControl>
                <Textarea placeholder="Details about the offer..." className="resize-none bg-background rounded-xl min-h-20 border-border text-foreground" {...field} value={field.value ?? ''} />
              </FormControl>
            </FormItem>
          )}
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <FormField
          control={form.control}
          name="priority"
          render={({ field }) => (
            <FormItem className="p-4 rounded-2xl border border-border bg-muted/40">
              <div className="flex items-center gap-2 mb-3">
                <Star className="w-4 h-4 text-primary fill-primary/20" />
                <FormLabel className="font-black text-[11px] uppercase tracking-wider">Display Order</FormLabel>
              </div>
              <Select onValueChange={field.onChange} value={field.value == null ? '' : String(field.value)}>
                <FormControl>
                  <SelectTrigger className="bg-background h-11 rounded-xl border-border">
                    <SelectValue />
                  </SelectTrigger>
                </FormControl>
                <SelectContent className="rounded-xl border-border bg-popover text-popover-foreground">
                  {PRIORITY_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value.toString()}>{opt.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="isActive"
          render={({ field }) => (
            <FormItem className={cn(
              'flex flex-row items-center justify-between rounded-2xl border p-4 transition-all',
              isLimitReached && !field.value ? 'opacity-60 bg-muted' : 'bg-muted/40 border-border'
            )}>
              <div className="space-y-1">
                <Label className="text-[11px] font-black uppercase tracking-wider flex items-center gap-1.5 text-foreground">
                  Visible <Switch checked={field.value} className="hidden" />
                </Label>
                <p className="text-[10px] text-muted-foreground leading-tight">
                  {isLimitReached && !field.value ? 'Max Limit Reached' : 'Show on storefront'}
                </p>
              </div>
              <FormControl>
                <Switch
                  checked={field.value}
                  onCheckedChange={field.onChange}
                  disabled={isLimitReached && !field.value}
                  className="data-[state=checked]:bg-primary"
                />
              </FormControl>
            </FormItem>
          )}
        />
      </div>

      <section className="space-y-4 pt-2">
        <div className="flex items-center gap-2">
          <MousePointer2 className="w-4 h-4 text-primary" />
          <Label className="font-black text-[11px] uppercase tracking-widest text-foreground">Action Type</Label>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {LINK_TYPES.map((type) => {
            const Icon = type.icon;
            const isSelected = linkType === type.value;
            return (
              <button
                key={type.value}
                type="button"
                onClick={() => {
                  form.setValue('linkType', type.value, { shouldDirty: true, shouldValidate: true });
                  form.setValue('linkId', '', { shouldDirty: true, shouldValidate: true });
                  form.setValue('externalUrl', '', { shouldDirty: true, shouldValidate: true });
                }}
                className={cn(
                  'flex flex-col items-center justify-center p-3 rounded-2xl border transition-all gap-1.5 h-20',
                  isSelected
                    ? 'border-primary bg-primary/10 text-primary ring-2 ring-primary/20'
                    : 'border-border bg-background text-muted-foreground hover:bg-accent'
                )}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[9px] font-black uppercase tracking-tight text-center">{type.label}</span>
              </button>
            );
          })}
        </div>

        <div className="min-h-12 space-y-2">
          {linkType === 'menu_item' && (
            <FormField
              control={form.control}
              name="linkId"
              render={({ field }) => (
                <FormItem>
                  <Select onValueChange={field.onChange} value={field.value ?? ''}>
                    <FormControl>
                      <SelectTrigger className="h-12 rounded-xl bg-background border-border text-foreground"><SelectValue placeholder="Search product..." /></SelectTrigger>
                    </FormControl>
                    <SelectContent className="rounded-xl border-border bg-popover text-popover-foreground max-h-62.5">
                      {items.map((item: MenuItem) => <SelectItem key={item.id} value={item.id}>{item.name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                  <FormMessage className="text-[10px]" />
                </FormItem>
              )}
            />
          )}

          {linkType === 'category' && (
            <FormField
              control={form.control}
              name="linkId"
              render={({ field }) => (
                <FormItem>
                  <Select onValueChange={field.onChange} value={field.value ?? ''}>
                    <FormControl>
                      <SelectTrigger className="h-12 rounded-xl bg-background border-border text-foreground"><SelectValue placeholder="Select category..." /></SelectTrigger>
                    </FormControl>
                    <SelectContent className="rounded-xl border-border bg-popover text-popover-foreground max-h-62.5">
                      {categories.map((category: Category) => <SelectItem key={category.id} value={category.id}>{category.name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                  <FormMessage className="text-[10px]" />
                </FormItem>
              )}
            />
          )}

          {linkType === 'external' && (
            <FormField
              control={form.control}
              name="externalUrl"
              render={({ field }) => (
                <FormItem>
                  <FormControl>
                    <Input placeholder="https://..." className="h-12 bg-background rounded-xl border-border text-foreground" {...field} value={field.value ?? ''} />
                  </FormControl>
                  <FormMessage className="text-[10px]" />
                </FormItem>
              )}
            />
          )}
        </div>
      </section>
    </div>
  );
}
