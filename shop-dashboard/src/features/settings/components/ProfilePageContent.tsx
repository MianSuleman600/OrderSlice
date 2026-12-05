'use client';

import { useEffect, useRef } from 'react';
import { AppImage } from '@/src/components/media/AppImage';
import { toast } from 'sonner';
import { Camera, Store, Save, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useShop } from '@/src/features/auth/hooks/useShop';
import { useShopProfile } from '@/src/features/shop/hooks/useShopProfile';
import { shopService } from '@/src/features/shop/services/shopService';
import { useProfileDraft } from '@/src/features/settings/hooks/useProfileDraft';
import { UploadFeedback, takePhoto } from '@/src/lib/media/ImageUploader';
import { requireImageAssetId } from '@/src/lib/media/asset';
import { IMAGE_ACCEPT, isImageUploadBusy, uploadLabel, useImageUpload } from '@/src/lib/media/useImageUpload';
import { ButtonLoadingContent, LoadingSpinner } from '@/components/ui/loading';

export default function ShopProfilePage() {
  const { shop } = useShop();
  const { profile, isLoading, isSaving, saveProfile } = useShopProfile(shop?.id);
  const { model, update, reset } = useProfileDraft(profile);
  const bannerInputRef = useRef<HTMLInputElement>(null);
  const logoInputRef = useRef<HTMLInputElement>(null);

  const logoUpload = useImageUpload({
    folder: 'shop-branding',
    send: (file, transfer) => shopService.uploadBrandingImage(file, 'shop-logo', transfer, true),
    onSuccess: ({ url, assetId }) => {
      update('logoAssetId', requireImageAssetId(assetId));
      update('logoUrl', url);
      toast.success('Logo uploaded');
    },
  });
  const bannerUpload = useImageUpload({
    folder: 'shop-branding',
    send: (file, transfer) => shopService.uploadBrandingImage(file, 'shop-banner', transfer, true),
    onSuccess: ({ url, assetId }) => {
      update('bannerAssetId', requireImageAssetId(assetId));
      update('bannerUrl', url);
      toast.success('Banner uploaded');
    },
  });
  const { reset: resetLogo } = logoUpload;
  const { reset: resetBanner } = bannerUpload;
  useEffect(() => {
    resetLogo();
    resetBanner();
  }, [shop?.id, resetLogo, resetBanner]);

  const uploadingLogo = isImageUploadBusy(logoUpload.status);
  const uploadingBanner = isImageUploadBusy(bannerUpload.status);
  const uploading = uploadingLogo || uploadingBanner;
  const progress = uploadingLogo ? logoUpload.progress : bannerUpload.progress;
  const logoUrl = logoUpload.previewUrl ?? model.logoUrl;
  const bannerUrl = bannerUpload.previewUrl ?? model.bannerUrl;
  const savedLogo = logoUrl === profile?.logoUrl ? profile?.logo : undefined;
  const savedBanner = bannerUrl === profile?.bannerUrl ? profile?.banner : undefined;

  if (!shop) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-muted-foreground">
        <Store className="h-12 w-12 mb-4 opacity-20" />
        <p className="font-bold">Shop profile not found.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-20">
      {/* Branding Section */}
      <section className="relative rounded-2xl sm:rounded-3xl border border-border bg-card overflow-hidden shadow-sm">
        <input ref={bannerInputRef} type="file" accept={IMAGE_ACCEPT} className="hidden" disabled={isSaving} onChange={event => { const file = takePhoto(event); if (file) void bannerUpload.upload(file); }} />
        <input ref={logoInputRef} type="file" accept={IMAGE_ACCEPT} className="hidden" disabled={isSaving} onChange={event => { const file = takePhoto(event); if (file) void logoUpload.upload(file); }} />

        {/* Banner Area */}
        <div
          role="button"
          tabIndex={0}
          className="relative h-32 sm:h-40 md:h-56 cursor-pointer group bg-muted/50"
          onClick={() => bannerInputRef.current?.click()}
        >
          {bannerUrl ? (
            <AppImage image={savedBanner ?? bannerUrl} alt="Shop cover" fill fallback="shop" priority sizes="(min-width: 1280px) 1050px, 92vw" />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-muted-foreground/40 font-bold uppercase tracking-widest text-xs">
              Upload banner
            </div>
          )}
          <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors" />
          <div className="absolute right-3 bottom-3 sm:right-4 sm:bottom-4 h-9 w-9 sm:h-10 sm:w-10 rounded-full bg-background/90 border border-border shadow-lg flex items-center justify-center backdrop-blur-md">
            {uploadingBanner ? <LoadingSpinner size="sm" className="h-4 w-4" /> : <Camera className="h-4 w-4 text-foreground" />}
          </div>
        </div>

        {/* Logo Placement */}
        <div className="px-6 pb-6 pt-16 sm:pt-0 relative">
          <div 
            className="absolute -top-12 left-1/2 -translate-x-1/2 sm:left-8 sm:translate-x-0 h-28 w-28 sm:h-32 sm:w-32 rounded-3xl border-4 border-card bg-muted shadow-xl overflow-hidden cursor-pointer group transition-transform hover:scale-105"
            onClick={() => logoInputRef.current?.click()}
          >
            {logoUrl ? (
              <AppImage image={savedLogo ?? logoUrl} alt="Shop profile" fill fallback="avatar" sizes="128px" />
            ) : (
              <div className="flex h-full w-full items-center justify-center bg-primary/10">
                <Store className="h-8 w-8 text-primary" />
              </div>
            )}
            <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition-colors flex items-center justify-center">
              {uploadingLogo ? <LoadingSpinner size="md" className="h-6 w-6 text-white" /> : <Camera className="h-6 w-6 text-white opacity-0 group-hover:opacity-100 transition-opacity" />}
            </div>
          </div>
          
          <div className="text-center sm:text-left sm:ml-40 mt-2 sm:mt-4">
             <h2 className="text-xl font-black text-foreground">{model.shopName || "Untitled Shop"}</h2>
             <p className="text-sm text-muted-foreground font-medium">{model.city || "Location not set"}</p>
          </div>
        </div>
      </section>

      <UploadFeedback state={bannerUpload} disabled={isSaving} />
      <UploadFeedback state={logoUpload} disabled={isSaving} />

      {/* Details Form */}
      <section className="rounded-3xl border border-border bg-card p-6 sm:p-8 space-y-8 shadow-sm">
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-1.5">
              <label className="text-[10px] font-black text-muted-foreground uppercase tracking-widest ml-1">Shop Brand Name</label>
              <Input className="h-12 rounded-xl bg-muted/30 border-border focus:ring-primary/20" value={model.shopName} onChange={(e) => update('shopName', e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <label className="text-[10px] font-black text-muted-foreground uppercase tracking-widest ml-1">City / Region</label>
              <Input className="h-12 rounded-xl bg-muted/30 border-border focus:ring-primary/20" value={model.city} onChange={(e) => update('city', e.target.value)} />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-[10px] font-black text-muted-foreground uppercase tracking-widest ml-1">Physical Address</label>
            <Input
              className="h-12 rounded-xl bg-muted/30 border-border focus:ring-primary/20"
              placeholder="e.g. Shop #4, Block 12-B, Main Commercial"
              value={model.addressLine1}
              onChange={(e) => update('addressLine1', e.target.value)}
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-1.5">
              <label className="text-[10px] font-black text-muted-foreground uppercase tracking-widest ml-1">Customer Support Phone</label>
              <Input className="h-12 rounded-xl bg-muted/30 border-border focus:ring-primary/20" value={model.supportPhone} onChange={(e) => update('supportPhone', e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <label className="text-[10px] font-black text-muted-foreground uppercase tracking-widest ml-1">Business Email</label>
              <Input className="h-12 rounded-xl bg-muted/30 border-border focus:ring-primary/20" value={model.supportEmail} onChange={(e) => update('supportEmail', e.target.value)} />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-[10px] font-black text-muted-foreground uppercase tracking-widest ml-1">Bio / Tagline</label>
            <Textarea
              rows={4}
              className="rounded-xl bg-muted/30 border-border focus:ring-primary/20 resize-none p-4"
              placeholder="Tell your customers about your specialty..."
              value={model.description}
              onChange={(e) => update('description', e.target.value)}
            />
          </div>
        </div>

        <div className="flex flex-col sm:flex-row justify-end gap-3 pt-4 border-t border-border/50">
          <Button
            type="button"
            variant="outline"
            className="h-12 px-6 rounded-xl font-bold text-muted-foreground border-border hover:bg-muted"
            onClick={reset}
            disabled={isLoading || isSaving || uploading}
          >
            <RotateCcw className="mr-2 h-4 w-4" /> Reset Changes
          </Button>
          <Button
            className="h-12 px-8 rounded-xl font-bold bg-primary text-primary-foreground shadow-lg shadow-primary/20 hover:scale-[1.02] transition-transform"
            disabled={isLoading || isSaving || uploading}
            onClick={async () => {
              if (uploading || isSaving) return;
              try {
                await saveProfile(model);
                reset();
                toast.success('Shop profile updated successfully');
              } catch (error) {
                toast.error(error instanceof Error ? error.message : 'Failed to save profile');
              }
            }}
          >
            {uploading ? uploadLabel(progress) : isSaving ? (
              <ButtonLoadingContent label="Saving..." />
            ) : (
              <>
                <Save className="mr-2 h-4 w-4" />
                Save Profile
              </>
            )}
          </Button>
        </div>
      </section>
    </div>
  );
}
