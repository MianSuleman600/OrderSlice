'use client';

import { useEffect, useMemo, useState } from 'react';
import { Resolver, SubmitHandler, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from '@/components/ui/button';
import { Form } from '@/components/ui/form';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle as AlertDialogTitleComp,
} from '@/components/ui/alert-dialog';
import { ImageIcon, Info, Tag, AlertCircle, Settings2 } from 'lucide-react';
import { menuItemSchema, MenuItemFormData } from '@/src/features/menu/schemas/itemSchemas';
import { Category, MenuItem } from '@/src/features/menu/types';
import { getCategoryConfig } from '@/src/features/menu/utils/categoryUtils';
import { BasicInfoTab } from './BasicInfoTab';
import { ImagesTab } from './ImagesTab';
import { PricingVariantsTab } from './PricingVariantsTab';
import { ModifiersTab } from './ModifiersTab';
import { cn } from '@/lib/utils';
import { requireImageAssetId } from '@/src/lib/media/asset';
import { useImageUpload, isImageUploadBusy, uploadLabel } from '@/src/lib/media/useImageUpload';
import { itemService } from '../../services/itemService';
import { ButtonLoadingContent } from '@/components/ui/loading';

interface ItemFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  categoryId: string;
  categories: Category[];
  item?: MenuItem | null;
  onSubmit: (data: MenuItemFormData) => void;
  isSubmitting: boolean;
}

type TabKey = 'basic' | 'pricing' | 'images' | 'modifiers';

const TAB_FIELDS: Record<TabKey, (keyof MenuItemFormData)[]> = {
  basic:     ['categoryId', 'name', 'description', 'preparationTime', 'displayPriority', 'isActive', 'isFeatured', 'isBestseller', 'isNew'],
  pricing:   ['basePrice', 'originalBasePrice', 'hasVariants', 'variants', 'trackInventory'],
  images:    ['imageUrl', 'imageAlt'],
  modifiers: [],
};

const TABS: { key: TabKey; label: string; icon: React.ReactNode }[] = [
  { key: 'basic',     label: 'Basic Info', icon: <Info className="w-3.5 h-3.5" /> },
  { key: 'pricing',   label: 'Pricing',    icon: <Tag className="w-3.5 h-3.5" /> },
  { key: 'images',    label: 'Image *',    icon: <ImageIcon className="w-3.5 h-3.5" /> },
  { key: 'modifiers', label: 'Modifiers',  icon: <Settings2 className="w-3.5 h-3.5" /> },
];

export function ItemFormDialog({
  open,
  onOpenChange,
  categoryId,
  categories,
  item,
  onSubmit,
  isSubmitting,
}: ItemFormDialogProps) {
  const isEditing = !!item;
  const [activeTab, setActiveTab] = useState<TabKey>('basic');
  // Controls the "discard unsaved changes?" confirmation dialog.
  const [confirmDiscardOpen, setConfirmDiscardOpen] = useState(false);

  const defaultValues: MenuItemFormData = useMemo(
    () => ({
      categoryId,
      name: '',
      nameUr: '',
      spiceLevel: 0,
      description: '',
      hasVariants: false,
      basePrice: 0,
      originalBasePrice: undefined,
      preparationTime: 20,
      isActive: true,
      isFeatured: false,
      isBestseller: false,
      isNew: false,
      displayPriority: 0,
      trackInventory: false,
      inventoryTrackingMode: 'manual',
      imageUrl: '',
      imageAlt: '',
      variants: [],
    }),
    [categoryId]
  );

  const form = useForm<MenuItemFormData>({
    resolver: zodResolver(menuItemSchema) as Resolver<MenuItemFormData>,
    defaultValues,
    mode: 'onChange', // ✅ Real-time validation so button disables/enables live
  });
  const imageUpload = useImageUpload({
    folder: 'menu-items',
    send: itemService.uploadImage,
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

  const watchedCategoryId = useWatch({ control: form.control, name: 'categoryId' });
  const selectedCategory = categories.find((c) => c.id === (watchedCategoryId || categoryId));
  const categoryName = selectedCategory?.name ?? '';

  useEffect(() => {
    const config = getCategoryConfig(categoryName);
    if (!config.supportsVariants) {
      form.setValue('hasVariants', false, { shouldDirty: true });
      form.setValue('variants', [], { shouldDirty: true });
    }
  }, [categoryName, form]);

  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => setActiveTab('basic'), 0);
    return () => clearTimeout(t);
  }, [open]);

  useEffect(() => {
    if (!open) return;

    if (item) {
      form.reset({
        categoryId:            item.categoryId,
        name:                  item.name,
        nameUr:                item.nameUr || '',
        spiceLevel:            item.spiceLevel ?? 0,
        description:           item.description || '',
        hasVariants:           item.hasVariants ?? false,

        // ✅ FIX: Prisma Decimal fields are serialised as STRINGS in JSON
        basePrice:             Number(item.sellingPrice) || 0,
        originalBasePrice:     item.originalPrice != null
                                 ? Number(item.originalPrice)
                                 : undefined,

        // displayPrepTime is the backend field name
        preparationTime:       item.displayPrepTime ?? 20,

        isActive:              item.isActive ?? true,

        // itemBadge is the single backend enum; map back to booleans for the form
        isFeatured:            item.itemBadge === 'featured',
        isBestseller:          item.itemBadge === 'bestseller',
        isNew:                 item.itemBadge === 'new',

        displayPriority:       item.displayPriority ?? 0,
        trackInventory:        item.trackInventory ?? false,
        inventoryTrackingMode: 'manual',
        imageUrl:              item.imageUrl ?? '',
        // No persisted alt yet (backend lacks the field); default to the item name.
        imageAlt:             item.name ?? '',

        // ✅ FIX: variant prices are also Decimal strings from the API
        variants: item.variants?.map((v) => ({
          sizeName:      v.sizeName,
          servesPeople:  v.servesPeople ?? undefined,
          slices:        v.slices ?? undefined,
          sellingPrice:  Number(v.sellingPrice),
          originalPrice: v.originalPrice != null ? Number(v.originalPrice) : undefined,
          isAvailable:   v.isAvailable,
        })) ?? [],
      });
      return;
    }

    form.reset(defaultValues);
  }, [open, item, form, defaultValues]);

  const formErrors  = form.formState.errors;
  const tabHasError = (tabKey: TabKey) =>
    TAB_FIELDS[tabKey].some((field) => !!formErrors[field]);

  const handleSubmit: SubmitHandler<MenuItemFormData> = (data) => {
    if (!isUploadingImage && !isSubmitting) onSubmit(data);
  };

  // Unsaved-changes guard: if the form is dirty, confirm before closing
  // (covers Cancel button, overlay click and Escape via Dialog's onOpenChange).
  const requestClose = () => {
    if (form.formState.isDirty) {
      setConfirmDiscardOpen(true);
      return;
    }
    onOpenChange(false);
  };

  const handleDialogOpenChange = (next: boolean) => {
    // Opening (or programmatic open) passes straight through.
    if (next) {
      onOpenChange(true);
      return;
    }
    requestClose();
  };

  const confirmDiscard = () => {
    setConfirmDiscardOpen(false);
    onOpenChange(false);
  };

  // ✅ Determine if the submit button should be disabled
  const isFormValid = form.formState.isValid;
  const isButtonDisabled = isSubmitting || isUploadingImage || (!isEditing && !isFormValid);

  return (
    <>
    <Dialog open={open} onOpenChange={handleDialogOpenChange}>
      <DialogContent className="sm:max-w-2xl p-0 gap-0 overflow-hidden max-h-[90vh] flex flex-col border-border">

        <DialogHeader className="px-6 pt-6 pb-4 border-b border-border bg-card shrink-0">
          <div className="flex items-start gap-3 mb-4">
            <span className="w-1.5 h-6 rounded-full bg-primary shrink-0 mt-0.5" />
            <div>
              <DialogTitle className="text-base font-semibold text-foreground">
                {isEditing ? 'Edit Menu Item' : 'New Menu Item'}
              </DialogTitle>
              <p className="text-xs text-muted-foreground mt-0.5">
                {categoryName
                  ? `${categoryName} — ${isEditing ? 'Update details' : 'Fill in details to add'}`
                  : isEditing
                  ? 'Update the details for this item'
                  : 'Fill in the details to add a new item'}
              </p>
            </div>
          </div>

          <div className="flex gap-1 bg-muted/60 rounded-lg p-1">
            {TABS.map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={cn(
                  'flex-1 flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-md text-xs font-medium transition-all duration-150 relative',
                  activeTab === tab.key
                    ? 'bg-card text-foreground shadow-sm border border-border'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                {tab.icon}
                {tab.label}
                {tabHasError(tab.key) && (
                  <span className="absolute top-1 right-1.5 w-1.5 h-1.5 rounded-full bg-destructive" />
                )}
              </button>
            ))}
          </div>
        </DialogHeader>

        <Form {...form}>
          <form
            onSubmit={form.handleSubmit(handleSubmit)}
            className="flex flex-col flex-1 overflow-hidden"
          >
            <div className="flex-1 overflow-y-auto px-6 py-5">
              {activeTab === 'basic'     && <BasicInfoTab form={form} categories={categories} />}
              {activeTab === 'pricing'   && <PricingVariantsTab form={form} categoryName={categoryName} />}
              {activeTab === 'images'    && (
                <ImagesTab form={form} imageUpload={imageUpload} disabled={isSubmitting} />
              )}
              {activeTab === 'modifiers' && <ModifiersTab menuItemId={item?.id ?? null} />}
            </div>

            <div className="shrink-0 flex items-center justify-between gap-3 px-6 py-4 border-t border-border bg-muted/30">
              {/* Validation hint for new items */}
              <div className="flex-1 min-w-0">
                {!isEditing && !isFormValid && (
                  <p className="text-[11px] text-muted-foreground flex items-center gap-1.5">
                    <AlertCircle className="w-3 h-3 text-amber-500 shrink-0" />
                    <span>Fill in all required fields to enable creation</span>
                  </p>
                )}
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={requestClose}
                  disabled={isSubmitting || isUploadingImage}
                  className="border-border"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  disabled={isButtonDisabled}
                  className="bg-primary text-primary-foreground hover:opacity-90 min-w-[110px]"
                >
                  {isUploadingImage ? uploadLabel(imageUpload.progress) : isSubmitting ? (
                    <ButtonLoadingContent label="Saving..." />
                  ) : isEditing ? (
                    'Update Item'
                  ) : (
                    'Create Item'
                  )}
                </Button>
              </div>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>

      {/* Unsaved-changes discard confirmation */}
      <AlertDialog open={confirmDiscardOpen} onOpenChange={setConfirmDiscardOpen}>
        <AlertDialogContent role="alertdialog" aria-label="Discard unsaved changes">
          <AlertDialogHeader>
            <AlertDialogTitleComp className="flex items-center gap-2">
              <AlertCircle className="w-5 h-5 text-amber-500" aria-hidden />
              Discard unsaved changes?
            </AlertDialogTitleComp>
            <AlertDialogDescription>
              You have unsaved changes to this item. If you close now, your changes will be lost.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep editing</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={confirmDiscard}>
              Discard changes
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
