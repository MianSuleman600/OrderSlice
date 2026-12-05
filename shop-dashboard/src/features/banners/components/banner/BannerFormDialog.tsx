'use client';

import { useEffect, useMemo, useRef } from 'react';
import { useForm, type FieldNamesMarkedBoolean, type SubmitErrorHandler } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { bannerSchema, BannerFormData } from '@/src/features/banners/schemas/bannerSchema';
import { Banner } from '@/src/features/banners/types';
import { BANNER_CONFIG } from '@/src/features/banners/utils/constants';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Form } from '@/components/ui/form';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Info, Target, CalendarDays, Sparkles } from 'lucide-react';
import { BasicInfoTab } from './BasicInfoTab';
import { TargetingTab } from './TargetingTab';
import { SchedulingTab } from './SchedulingTab';
import { requireImageAssetId } from '@/src/lib/media/asset';
import { useImageUpload, isImageUploadBusy, uploadLabel } from '@/src/lib/media/useImageUpload';
import { bannerService } from '../../services/bannerService';
import { ButtonLoadingContent } from '@/components/ui/loading';

export const DEFAULT_BANNER_FORM_VALUES: BannerFormData = {
  title: '',
  imageUrl: '',
  linkType: 'none',
  isActive: true,
  priority: 5,
  targetDays: [],
  targetWeather: [],
  targetCustomerType: [],
  hasCountdown: false,
};

interface BannerFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  banner?: Banner | null;
  existingBanners: Banner[];
  onSubmit: (data: Partial<BannerFormData>) => void;
  isSubmitting: boolean;
}

const pickDirtyValues = (
  values: BannerFormData,
  dirtyFields: FieldNamesMarkedBoolean<BannerFormData>
): Partial<BannerFormData> => {
  const result: Partial<Record<keyof BannerFormData, BannerFormData[keyof BannerFormData]>> = {};

  for (const key of Object.keys(dirtyFields) as Array<keyof BannerFormData>) {
    if (!dirtyFields[key]) continue;
    result[key] = values[key];
  }

  return result as Partial<BannerFormData>;
};

export function BannerFormDialog({
  open,
  onOpenChange,
  banner,
  existingBanners,
  onSubmit,
  isSubmitting,
}: BannerFormDialogProps) {
  const isEditing = !!banner;

  const form = useForm<BannerFormData>({
    resolver: zodResolver(bannerSchema),
    defaultValues: DEFAULT_BANNER_FORM_VALUES,
  });
  const imageUpload = useImageUpload({
    folder: 'banners',
    send: bannerService.uploadImage,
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

  const isBusy = isSubmitting || isUploadingImage;
  const { reset } = form;
  const initializedForRef = useRef<string | null>(null);

  const closeDialog = () => {
    if (typeof document !== 'undefined' && document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    onOpenChange(false);
  };

  const isLimitReached = useMemo(() => {
    const activeCount = existingBanners.filter((b) => b.isActive).length;
    if (isEditing && banner?.isActive) return false;
    return activeCount >= (BANNER_CONFIG?.MAX_ACTIVE_COUNT ?? 3);
  }, [existingBanners, isEditing, banner]);

  const initializationKey = open
    ? `${banner?.id ?? 'new'}:${isLimitReached ? 'limited' : 'available'}`
    : null;

  useEffect(() => {
    if (!open) {
      initializedForRef.current = null;
      return;
    }

    if (initializedForRef.current === initializationKey) {
      return;
    }

    initializedForRef.current = initializationKey;

    if (banner) {
      reset({
        title: banner.title,
        subtitle: banner.subtitle || '',
        imageUrl: banner.imageUrl,
        linkType: banner.linkType,
        linkId: banner.linkId || '',
        externalUrl: banner.externalUrl || '',
        isActive: banner.isActive,
        priority: banner.priority,
        targetDays: banner.targetDays || [],
        targetWeather: banner.targetWeather || [],
        targetCustomerType: banner.targetCustomerType || [],
        startDate: banner.startDate,
        endDate: banner.endDate,
        hasCountdown: banner.hasCountdown,
        countdownEnd: banner.countdownEnd,
      });
      return;
    }

    reset({ ...DEFAULT_BANNER_FORM_VALUES, isActive: !isLimitReached });
  }, [open, banner, isLimitReached, initializationKey, reset]);

  const handleInvalidSubmit: SubmitErrorHandler<BannerFormData> = (errors) => {
    const firstError = Object.values(errors)[0];
    toast.error(firstError?.message ?? 'Please fix the form errors before publishing.');
  };

  const handleValidSubmit = (data: BannerFormData) => {
    if (isBusy) return;
    if (isEditing) {
      const dirtyPayload = pickDirtyValues(data, form.formState.dirtyFields);
      if (Object.keys(dirtyPayload).length === 0) {
        toast.error('No changes to update yet.');
        return;
      }
      onSubmit(dirtyPayload);
      return;
    }

    onSubmit(data);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        if (isBusy) return;
        if (!v && typeof document !== 'undefined' && document.activeElement instanceof HTMLElement) {
          document.activeElement.blur();
        }
        onOpenChange(v);
      }}
    >
      <DialogContent onCloseAutoFocus={(event) => event.preventDefault()} className="sm:max-w-3xl p-0 overflow-hidden flex flex-col h-[92vh] sm:h-[85vh] border-none sm:border border-border bg-background shadow-2xl">
        <DialogHeader className="p-5 sm:p-6 pb-2 border-b border-border bg-background/80 backdrop-blur-md z-20">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-primary/10 flex items-center justify-center">
              <Sparkles className="w-5 h-5 text-primary" />
            </div>
            <div>
              <DialogTitle className="text-xl font-black uppercase tracking-tight text-foreground">
                {isEditing ? 'Edit Campaign' : 'New Campaign'}
              </DialogTitle>
              <DialogDescription className="text-[11px] font-medium leading-none mt-1 text-muted-foreground">
                {isLimitReached && !banner?.isActive
                  ? 'Max active limit reached. Saving as draft.'
                  : 'Design your storefront banner and targeting logic.'}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleValidSubmit, handleInvalidSubmit)} className="flex flex-col flex-1 overflow-hidden">
            <div className="flex-1 overflow-y-auto overflow-x-hidden scrollbar-hide">
              <Tabs defaultValue="basic" className="w-full">
                <div className="sticky top-0 bg-background/95 backdrop-blur-sm z-10 px-4 py-3 border-b border-border">
                  <TabsList className="grid w-full grid-cols-3 bg-muted p-1 rounded-xl h-11">
                    <TabsTrigger value="basic" className="rounded-lg text-xs font-bold data-[state=active]:bg-background data-[state=active]:text-primary data-[state=active]:shadow-sm transition-all">
                      <Info className="w-3.5 h-3.5 mr-1.5 hidden sm:inline" /> Content
                    </TabsTrigger>
                    <TabsTrigger value="targeting" className="rounded-lg text-xs font-bold data-[state=active]:bg-background data-[state=active]:text-primary data-[state=active]:shadow-sm transition-all">
                      <Target className="w-3.5 h-3.5 mr-1.5 hidden sm:inline" /> Audience
                    </TabsTrigger>
                    <TabsTrigger value="scheduling" className="rounded-lg text-xs font-bold data-[state=active]:bg-background data-[state=active]:text-primary data-[state=active]:shadow-sm transition-all">
                      <CalendarDays className="w-3.5 h-3.5 mr-1.5 hidden sm:inline" /> Timeline
                    </TabsTrigger>
                  </TabsList>
                </div>

                <div className="p-4 sm:p-6 pb-24">
                  <TabsContent value="basic" className="mt-0 outline-none">
                    <BasicInfoTab
                      form={form}
                      imageUpload={imageUpload}
                      disabled={isSubmitting}
                      isLimitReached={isLimitReached}
                    />
                  </TabsContent>
                  <TabsContent value="targeting" className="mt-0 outline-none">
                    <TargetingTab form={form} />
                  </TabsContent>
                  <TabsContent value="scheduling" className="mt-0 outline-none">
                    <SchedulingTab form={form} />
                  </TabsContent>
                </div>
              </Tabs>
            </div>

            <DialogFooter className="p-4 sm:p-6 border-t border-border bg-background/80 backdrop-blur-md flex flex-row items-center justify-end gap-3 z-20">
              <Button
                type="button"
                variant="ghost"
                onClick={closeDialog}
                className="flex-1 sm:flex-none font-bold text-xs uppercase tracking-widest text-muted-foreground hover:text-foreground"
              >
                Discard
              </Button>
              <Button
                type="submit"
                disabled={isBusy}
                className="flex-1 h-11 rounded-2xl bg-primary text-xs font-black uppercase tracking-widest text-primary-foreground shadow-lg shadow-primary/20 transition-all active:scale-95 hover:opacity-90 disabled:opacity-50 sm:min-w-40"
              >
                {isUploadingImage ? uploadLabel(imageUpload.progress) : isSubmitting ? (
                  <ButtonLoadingContent label={isEditing ? 'Updating...' : 'Publishing...'} />
                ) : (
                  isEditing ? 'Update Campaign' : 'Publish Now'
                )}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

