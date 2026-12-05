import { useMemo, useState } from 'react';
import type { ShopProfilePayload } from '@/src/features/shop/schemas/shopSchemas';

export type ProfileDraft = {
  shopName: string;
  logoUrl: string;
  bannerUrl: string;
  logoAssetId?: string;
  bannerAssetId?: string;
  description: string;
  supportPhone: string;
  supportEmail: string;
  addressLine1: string;
  city: string;
};

const EMPTY_PROFILE_DRAFT: ProfileDraft = {
  shopName: '',
  logoUrl: '',
  bannerUrl: '',
  description: '',
  supportPhone: '',
  supportEmail: '',
  addressLine1: '',
  city: '',
};

export function useProfileDraft(profile: ShopProfilePayload | null) {
  const [draft, setDraft] = useState<ProfileDraft | null>(null);

  const base = useMemo<ProfileDraft>(() => {
    if (!profile) return EMPTY_PROFILE_DRAFT;
    return {
      shopName: profile.shopName ?? '',
      logoUrl: profile.logoUrl ?? '',
      bannerUrl: profile.bannerUrl ?? '',
      description: profile.description ?? '',
      supportPhone: profile.supportPhone ?? '',
      supportEmail: profile.supportEmail ?? '',
      addressLine1: profile.addressLine1 ?? '',
      city: profile.city ?? '',
    };
  }, [profile]);

  const model = draft ?? base;

  const update = (field: keyof ProfileDraft, value: string) => {
    setDraft((prev) => ({ ...(prev ?? base), [field]: value }));
  };

  const reset = () => {
    setDraft(null);
  };

  return {
    model,
    update,
    reset,
  };
}
