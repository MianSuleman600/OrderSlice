'use client';

import { ChangeEvent, useRef, useState } from 'react';
import Image from 'next/image';
import { toast } from 'sonner';
import { Camera, Store, Save, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useShop } from '@/src/features/auth/hooks/useShop';
import { useShopProfile } from '@/src/features/shop/hooks/useShopProfile';
import { shopService } from '@/src/features/shop/services/shopService';
import { useProfileDraft } from '@/src/features/settings/hooks/useProfileDraft';
import { ButtonLoadingContent, LoadingSpinner } from '@/components/ui/loading';

export default function ShopProfilePage() {
  const { shop } = useShop();
  const { profile, isLoading, isSaving, saveProfile } = useShopProfile(shop?.id);
  const { model, update, reset } = useProfileDraft(profile);
  const [uploadingField, setUploadingField] = useState<'logo' | 'banner' | null>(null);
  const bannerInputRef = useRef<HTMLInputElement>(null);
  const logoInputRef = useRef<HTMLInputElement>(null);

  const uploadBrandingImage = async (field: 'logo' | 'banner', file: File) => {
    setUploadingField(field);
    try {
      const target = field === 'logo' ? 'shop-logo' : 'shop-banner';
      const uploaded = await shopService.uploadBrandingImage(file, target);
      update(field === 'logo' ? 'logoUrl' : 'bannerUrl', uploaded.url);
      toast.success(`${field === 'logo' ? 'Logo' : 'Banner'} uploaded`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Image upload failed');
    } finally {
      setUploadingField(null);
    }
  };

  const handleFileChange = (field: 'logo' | 'banner') => async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    await uploadBrandingImage(field, file);
    event.target.value = '';
  };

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
        <input ref={bannerInputRef} type="file" accept="image/*" className="hidden" onChange={handleFileChange('banner')} />
        <input ref={logoInputRef} type="file" accept="image/*" className="hidden" onChange={handleFileChange('logo')} />

        {/* Banner Area */}
        <div
          role="button"
          tabIndex={0}
          className="relative h-32 sm:h-40 md:h-56 cursor-pointer group bg-muted/50"
          onClick={() => bannerInputRef.current?.click()}
        >
          {model.bannerUrl ? (
            <Image src={model.bannerUrl} alt="Shop cover" fill unoptimized className="object-cover" />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-muted-foreground/40 font-bold uppercase tracking-widest text-xs">
              Upload banner
            </div>
          )}
          <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors" />
          <div className="absolute right-3 bottom-3 sm:right-4 sm:bottom-4 h-9 w-9 sm:h-10 sm:w-10 rounded-full bg-background/90 border border-border shadow-lg flex items-center justify-center backdrop-blur-md">
            {uploadingField === 'banner' ? <LoadingSpinner size="sm" className="h-4 w-4" /> : <Camera className="h-4 w-4 text-foreground" />}
          </div>
        </div>

        {/* Logo Placement */}
        <div className="px-6 pb-6 pt-16 sm:pt-0 relative">
          <div 
            className="absolute -top-12 left-1/2 -translate-x-1/2 sm:left-8 sm:translate-x-0 h-28 w-28 sm:h-32 sm:w-32 rounded-3xl border-4 border-card bg-muted shadow-xl overflow-hidden cursor-pointer group transition-transform hover:scale-105"
            onClick={() => logoInputRef.current?.click()}
          >
            {model.logoUrl ? (
              <Image src={model.logoUrl} alt="Shop profile" fill unoptimized className="object-cover" />
            ) : (
              <div className="flex h-full w-full items-center justify-center bg-primary/10">
                <Store className="h-8 w-8 text-primary" />
              </div>
            )}
            <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition-colors flex items-center justify-center">
              {uploadingField === 'logo' ? <LoadingSpinner size="md" className="h-6 w-6 text-white" /> : <Camera className="h-6 w-6 text-white opacity-0 group-hover:opacity-100 transition-opacity" />}
            </div>
          </div>
          
          <div className="text-center sm:text-left sm:ml-40 mt-2 sm:mt-4">
             <h2 className="text-xl font-black text-foreground">{model.shopName || "Untitled Shop"}</h2>
             <p className="text-sm text-muted-foreground font-medium">{model.city || "Location not set"}</p>
          </div>
        </div>
      </section>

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
            disabled={isLoading || isSaving}
          >
            <RotateCcw className="mr-2 h-4 w-4" /> Reset Changes
          </Button>
          <Button
            className="h-12 px-8 rounded-xl font-bold bg-primary text-primary-foreground shadow-lg shadow-primary/20 hover:scale-[1.02] transition-transform"
            disabled={isLoading || isSaving || uploadingField !== null}
            onClick={async () => {
              try {
                await saveProfile(model);
                reset();
                toast.success('Shop profile updated successfully');
              } catch (error) {
                toast.error(error instanceof Error ? error.message : 'Failed to save profile');
              }
            }}
          >
            {isSaving ? (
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
