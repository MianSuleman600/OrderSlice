// src/features/menu/components/item/ImagesTab.tsx
'use client';

import type { ImageUploadState } from '@/src/lib/media/useImageUpload';

import { UseFormReturn, useWatch } from 'react-hook-form';
import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { MenuItemFormData } from '@/src/features/menu/schemas/itemSchemas';
import { ImageUpload } from '../shared/ImageUpload';

interface ImagesTabProps {
  form: UseFormReturn<MenuItemFormData>;
  imageUpload: ImageUploadState;
  disabled?: boolean;
}

export function ImagesTab({ form, imageUpload, disabled }: ImagesTabProps) {
  // Use the typed alt text for the preview; fall back to the item name so the
  // image is never rendered with an empty alt attribute.
  const imageAlt = useWatch({ control: form.control, name: 'imageAlt' });
  const itemName = useWatch({ control: form.control, name: 'name' });
  const previewAlt = (imageAlt?.trim() || itemName?.trim() || 'Menu item image');

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3">
        <span className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Item Media</span>
        <div className="flex-1 h-px bg-border" />
      </div>

      <FormField
        control={form.control}
        name="imageUrl"
        render={({ field }) => (
          <FormItem className="space-y-3">
            <FormLabel className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Item Image <span className="text-destructive">*</span>
            </FormLabel>
            <FormControl>
              <ImageUpload
                value={field.value ?? undefined}
                onChange={url => {
                  form.setValue('imageAssetId', null, { shouldDirty: true });
                  field.onChange(url);
                }}
                state={imageUpload}
                disabled={disabled}
                alt={previewAlt}
              />
            </FormControl>
            <FormDescription className="text-[11px] text-muted-foreground">
              Upload a high-quality image of your menu item (recommended: 800×800px). This is required for customers to see your item.
            </FormDescription>
            <FormMessage />
          </FormItem>
        )}
      />

      <FormField
        control={form.control}
        name="imageAlt"
        render={({ field }) => (
          <FormItem className="space-y-3">
            <FormLabel className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Image Alt Text
            </FormLabel>
            <FormControl>
              <Input
                {...field}
                value={field.value ?? ''}
                placeholder="Describe the image for accessibility (e.g. Grilled chicken burger with fries)"
                maxLength={200}
              />
            </FormControl>
            <FormDescription className="text-[11px] text-muted-foreground">
              Optional. A short description used by screen readers. Defaults to the item name when left empty.
            </FormDescription>
            <FormMessage />
          </FormItem>
        )}
      />
    </div>
  );
}
