// src/features/menu/components/item/ImagesTab.tsx
'use client';

import { UseFormReturn } from 'react-hook-form';
import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { MenuItemFormData } from '@/src/features/menu/schemas/itemSchemas';
import { ImageUpload } from '../shared/ImageUpload';

interface ImagesTabProps {
  form: UseFormReturn<MenuItemFormData>;
  onUploadImage: (file: File) => Promise<{ url: string; key: string }>;
  isUploadingImage: boolean;
}

export function ImagesTab({ form, onUploadImage, isUploadingImage }: ImagesTabProps) {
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
                onChange={field.onChange}
                onUpload={onUploadImage}
                isUploading={isUploadingImage}
              />
            </FormControl>
            <FormDescription className="text-[11px] text-muted-foreground">
              Upload a high-quality image of your menu item (recommended: 800×800px). This is required for customers to see your item.
            </FormDescription>
            <FormMessage />
          </FormItem>
        )}
      />
    </div>
  );
}
