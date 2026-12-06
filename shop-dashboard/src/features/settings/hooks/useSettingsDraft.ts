import { useMemo, useState } from 'react';
import type { ShopProfilePayload } from '@/src/features/shop/schemas/shopSchemas';
import { SHOP_DEFAULTS } from '@/src/features/shop/schemas/shopSchemas';

export type SettingsDraft = {
  openingTime: string;
  closingTime: string;
  autoAcceptOrders: boolean;
  showInstructionChips: boolean;
  timezone: string;
  latitude?: number;
  longitude?: number;
  serviceRadiusKm: number;
  enabledPaymentMethods: ('cash' | 'jazzcash' | 'easypaisa')[];
  autoAcceptThresholdPerHour: number;
  maxConcurrentOrders: number;
  orderRejectionTimeoutMinutes: number;
  enableLoyaltyProgram: boolean;
  pointsPerRupee: number;
  pointsRedemptionThreshold: number;
  pointsRedemptionValue: number;
  loyaltyMinOrderValue: number;
  minOrderAmount: number;
  avgPrepTimeMins: number;
  taxRate: number;
  deliveryFee: number;
  freeDeliveryMin: number;
};

const EMPTY_SETTINGS_DRAFT: SettingsDraft = {
  openingTime: SHOP_DEFAULTS.openingTime,
  closingTime: SHOP_DEFAULTS.closingTime,
  autoAcceptOrders: false,
  showInstructionChips: true,
  timezone: SHOP_DEFAULTS.timezone,
  latitude: undefined,
  longitude: undefined,
  serviceRadiusKm: SHOP_DEFAULTS.serviceRadiusKm,
  enabledPaymentMethods: [...SHOP_DEFAULTS.enabledPaymentMethods],
  autoAcceptThresholdPerHour: SHOP_DEFAULTS.autoAcceptThresholdPerHour,
  maxConcurrentOrders: SHOP_DEFAULTS.maxConcurrentOrders,
  orderRejectionTimeoutMinutes: SHOP_DEFAULTS.orderRejectionTimeoutMinutes,
  enableLoyaltyProgram: SHOP_DEFAULTS.enableLoyaltyProgram,
  pointsPerRupee: SHOP_DEFAULTS.pointsPerRupee,
  pointsRedemptionThreshold: SHOP_DEFAULTS.pointsRedemptionThreshold,
  pointsRedemptionValue: SHOP_DEFAULTS.pointsRedemptionValue,
  loyaltyMinOrderValue: SHOP_DEFAULTS.loyaltyMinOrderValue,
  minOrderAmount: SHOP_DEFAULTS.minOrderAmount,
  avgPrepTimeMins: SHOP_DEFAULTS.avgPrepTimeMins,
  taxRate: SHOP_DEFAULTS.taxRate,
  deliveryFee: SHOP_DEFAULTS.deliveryFee,
  freeDeliveryMin: SHOP_DEFAULTS.freeDeliveryMin,
};

export function useSettingsDraft(profile: ShopProfilePayload | null) {
  const [draft, setDraft] = useState<SettingsDraft | null>(null);

  const base = useMemo<SettingsDraft>(() => {
    if (!profile) return EMPTY_SETTINGS_DRAFT;
    return {
      openingTime: profile.openingTime,
      closingTime: profile.closingTime,
      autoAcceptOrders: profile.autoAcceptOrders,
      showInstructionChips: profile.showInstructionChips ?? true,
      timezone: profile.timezone,
      latitude: profile.latitude,
      longitude: profile.longitude,
      serviceRadiusKm: profile.serviceRadiusKm,
      enabledPaymentMethods: [...(profile.enabledPaymentMethods ?? SHOP_DEFAULTS.enabledPaymentMethods)],
      autoAcceptThresholdPerHour: profile.autoAcceptThresholdPerHour ?? SHOP_DEFAULTS.autoAcceptThresholdPerHour,
      maxConcurrentOrders: profile.maxConcurrentOrders ?? SHOP_DEFAULTS.maxConcurrentOrders,
      orderRejectionTimeoutMinutes: profile.orderRejectionTimeoutMinutes ?? SHOP_DEFAULTS.orderRejectionTimeoutMinutes,
      enableLoyaltyProgram: profile.enableLoyaltyProgram ?? SHOP_DEFAULTS.enableLoyaltyProgram,
      pointsPerRupee: profile.pointsPerRupee ?? SHOP_DEFAULTS.pointsPerRupee,
      pointsRedemptionThreshold: profile.pointsRedemptionThreshold ?? SHOP_DEFAULTS.pointsRedemptionThreshold,
      pointsRedemptionValue: profile.pointsRedemptionValue ?? SHOP_DEFAULTS.pointsRedemptionValue,
      loyaltyMinOrderValue: profile.loyaltyMinOrderValue ?? SHOP_DEFAULTS.loyaltyMinOrderValue,
      minOrderAmount: profile.minOrderAmount ?? SHOP_DEFAULTS.minOrderAmount,
      avgPrepTimeMins: profile.avgPrepTimeMins ?? SHOP_DEFAULTS.avgPrepTimeMins,
      taxRate: profile.taxRate ?? SHOP_DEFAULTS.taxRate,
      deliveryFee: profile.deliveryFee ?? SHOP_DEFAULTS.deliveryFee,
      freeDeliveryMin: profile.freeDeliveryMin ?? SHOP_DEFAULTS.freeDeliveryMin,
    };
  }, [profile]);

  const model = draft ?? base;
  const isDirty = draft !== null;

  // All time combinations are valid (same-day, overnight, 24h). No error needed.

  const update = <K extends keyof SettingsDraft>(key: K, value: SettingsDraft[K]) => {
    setDraft((prev) => ({ ...(prev ?? base), [key]: value }));
  };

  const reset = () => {
    setDraft(null);
  };

  return {
    model,
    update,
    reset,
    isDirty,
    hasTimeError: false,
  };
}
