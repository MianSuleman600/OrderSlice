'use client';

import { useEffect } from 'react';
import { useForm, SubmitHandler } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { LayoutGrid, Type, AlignLeft } from 'lucide-react';

import {
  categorySchema,
  CategoryFormInput,
  CategoryFormData,
} from '@/src/features/menu/schemas/categorySchema';

import { Category } from '@/src/features/menu/types';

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
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';

import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { ImageUpload } from '../shared/ImageUpload';
import { requireImageAssetId } from '@/src/lib/media/asset';
import { useImageUpload, isImageUploadBusy, uploadLabel } from '@/src/lib/media/useImageUpload';
import { categoryService } from '../../services/categoryService';
import { ButtonLoadingContent } from '@/components/ui/loading';

interface CategoryFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  category?: Category | null;
  onSubmit: (data: CategoryFormData) => void;
  isSubmitting: boolean;
}

export function CategoryFormDialog({
  open,
  onOpenChange,
  category,
  onSubmit,
  isSubmitting,
}: CategoryFormDialogProps) {
  const isEditing = !!category;

  const form = useForm<CategoryFormInput, unknown, CategoryFormData>({
    resolver: zodResolver(categorySchema),
    defaultValues: {
      name: '',
      description: '',
      imageUrl: '',
      isActive: true,
    },
  });
  const imageUpload = useImageUpload({
    folder: 'categories',
    send: categoryService.uploadImage,
    onSuccess: ({ url, assetId }) => {
      form.setValue('imageAssetId', requireImageAssetId(assetId), { shouldDirty: true });
      form.setValue('imageUrl', url, { shouldDirty: true, shouldValidate: true });
    },
  });
  const isUploadingImage = isImageUploadBusy(imageUpload.status);
  const { reset: resetUpload } = imageUpload;

  useEffect(() => {
    if (!open) resetUpload();
  }, [open, resetUpload]);

  useEffect(() => {
    if (!open) return;
    form.reset(category ? {
      name: category.name,
      description: category.description ?? '',
      imageUrl: category.imageUrl ?? '',
      isActive: category.isActive ?? true,
    } : {
      name: '',
      description: '',
      imageUrl: '',
      isActive: true,
    });
  }, [open, category, form]);

  const handleSubmit: SubmitHandler<CategoryFormData> = (data) => {
    if (isUploadingImage || isSubmitting) return;
    onSubmit(data);
    if (!isEditing) form.reset();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-150 p-0 overflow-hidden border-border bg-card shadow-2xl">
        
        {/* Header Section */}
        <DialogHeader className="p-6 pb-4 border-b border-border/50 bg-muted/20">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-primary/10 text-primary">
              <LayoutGrid size={20} />
            </div>
            <div>
              <DialogTitle className="text-xl font-bold tracking-tight">
                {isEditing ? 'Update Category' : 'New Category'}
              </DialogTitle>
              <DialogDescription className="text-xs">
                {isEditing ? 'Modify existing category details' : 'Configure a new menu section'}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {/* Scrollable Form Area - Scrollbar Hidden via .scrollbar-hide */}
        <div className="max-h-[70vh] overflow-y-auto px-6 py-6 scrollbar-hide">
          <Form {...form}>
            <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-8">
              
              {/* Image Upload */}
              <FormField
                control={form.control}
                name="imageUrl"
                render={({ field }) => (
                  <FormItem className="space-y-3">
                    <FormLabel className="text-xs font-black uppercase tracking-widest text-muted-foreground">
                      Category Branding
                    </FormLabel>
                    <FormControl>
                      <ImageUpload
                        value={field.value || ''}
                        onChange={url => {
                  form.setValue('imageAssetId', null, { shouldDirty: true });
                  field.onChange(url);
                }}
                        state={imageUpload}
                        disabled={isSubmitting}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="grid grid-cols-1 gap-6">
                {/* Category Name */}
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="flex items-center gap-2 text-xs font-black uppercase tracking-widest text-muted-foreground">
                        <Type size={14} /> Category Name
                      </FormLabel>
                      <FormControl>
                        <Input 
                          placeholder="e.g., Speciality Pizza" 
                          className="bg-background border-border h-11" 
                          {...field} 
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* Description */}
                <FormField
                  control={form.control}
                  name="description"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="flex items-center gap-2 text-xs font-black uppercase tracking-widest text-muted-foreground">
                        <AlignLeft size={14} /> Description
                      </FormLabel>
                      <FormControl>
                        <Textarea
                          placeholder="Tell customers about this section..."
                          className="resize-none bg-background border-border min-h-25"
                          {...field}
                          value={field.value ?? ''}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* Active Toggle */}
                <FormField
                  control={form.control}
                  name="isActive"
                  render={({ field }) => (
                    <FormItem className="flex flex-row items-center justify-between rounded-xl border border-border bg-muted/10 p-4 mt-2">
                      <div className="space-y-0.5">
                        <FormLabel className="text-sm font-bold">Active Status</FormLabel>
                        <FormDescription className="text-[10px]">
                          Toggle visibility for customers on the storefront
                        </FormDescription>
                      </div>
                      <FormControl>
                        <Switch
                          checked={field.value}
                          onCheckedChange={field.onChange}
                        />
                      </FormControl>
                    </FormItem>
                  )}
                />
              </div>
            </form>
          </Form>
        </div>

        {/* Footer Section */}
        <DialogFooter className="p-6 pt-4 border-t border-border bg-muted/20 gap-3 sm:gap-0">
          <Button
            type="button"
            variant="ghost"
            className="font-bold text-xs uppercase tracking-widest"
            onClick={() => onOpenChange(false)}
            disabled={isSubmitting || isUploadingImage}
          >
            Cancel
          </Button>

          <Button 
            type="submit" 
            onClick={form.handleSubmit(handleSubmit)}
            className="px-8 font-black text-xs uppercase tracking-widest"
            disabled={isSubmitting || isUploadingImage}
          >
            {isUploadingImage ? uploadLabel(imageUpload.progress) : isSubmitting ? (
              <ButtonLoadingContent
                label={isEditing ? 'Saving changes...' : 'Creating category...'}
              />
            ) : isEditing ? (
              'Save Changes'
            ) : (
              'Create Category'
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
