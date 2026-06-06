'use client';

import { useCallback, useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { connectSocket } from '@/src/lib/socketClient';
import {
  ShopProfilePayload,
  UpdateShopProfilePayload,
  TaxDeliveryPayload,
} from '../schemas/shopSchemas';
import { shopService } from '../services/shopService';

const buildProfileQueryKey = (shopId?: string) =>
  ['shop-profile', shopId] as const;

export function useShopProfile(shopId?: string) {
  const queryClient = useQueryClient();
  const queryKey = buildProfileQueryKey(shopId);

  const {
    data: profile = null,
    isLoading,
    isFetching,
    error,
    refetch,
  } = useQuery<ShopProfilePayload | null>({
    queryKey,
    queryFn: async () => {
      if (!shopId) return null;
      return shopService.getProfile(shopId);
    },
    enabled: Boolean(shopId),
    staleTime: 30_000,
  });

  // ── Tax / Delivery mutation ────────────────────────────────────────────────
  const taxDeliveryMutation = useMutation({
    mutationFn: async (updates: TaxDeliveryPayload) => {
      if (!shopId) throw new Error('Missing shop id');
      return shopService.updateTaxDelivery(shopId, updates);
    },
  });

  // ── Save profile mutation ─────────────────────────────────────────────────
  const saveMutation = useMutation({
    mutationFn: async (updates: Omit<UpdateShopProfilePayload, 'shopId'>) => {
      if (!shopId) throw new Error('Missing shop id');
      return shopService.updateProfile({ shopId, ...updates });
    },
    onSuccess: (next) => {
      queryClient.setQueryData(queryKey, next);
    },
  });

  // ── Order-intake mutation ─────────────────────────────────────────────────
  const orderIntakeMutation = useMutation({
    mutationFn: async (isAcceptingOrders: boolean) => {
      if (!shopId) throw new Error('Missing shop id');
      return shopService.updateOrderIntake(shopId, isAcceptingOrders);
    },
    onSuccess: (next) => {
      queryClient.setQueryData(queryKey, next);
    },
    onError: () => {
      void queryClient.invalidateQueries({ queryKey });
    },
  });

  const fetchProfile = useCallback(async () => {
    const result = await refetch();
    return result.data ?? null;
  }, [refetch]);

  const saveProfile = useCallback(
    async (updates: Omit<UpdateShopProfilePayload, 'shopId'>) =>
      saveMutation.mutateAsync(updates),
    [saveMutation],
  );

  const updateOrderIntake = useCallback(
    async (isAcceptingOrders: boolean) =>
      orderIntakeMutation.mutateAsync(isAcceptingOrders),
    [orderIntakeMutation],
  );

  const saveTaxDelivery = useCallback(
    async (updates: TaxDeliveryPayload) =>
      taxDeliveryMutation.mutateAsync(updates),
    [taxDeliveryMutation],
  );

  // ── Socket: real-time shop settings updates ───────────────────────────────
  useEffect(() => {
    if (!shopId) return;

    const socket = connectSocket();

    const handler = (data: { payload: Partial<ShopProfilePayload> }) => {
      queryClient.setQueryData<ShopProfilePayload | null>(
        buildProfileQueryKey(shopId),
        (current) => {
          if (!current) return current;
          const updates: Partial<ShopProfilePayload> = {};
          if (typeof data.payload?.isAcceptingOrders === 'boolean') {
            updates.isAcceptingOrders = data.payload.isAcceptingOrders;
          }
          if (
            typeof data.payload?.ordersPausedAt === 'string' ||
            data.payload?.ordersPausedAt === null
          ) {
            updates.ordersPausedAt = data.payload.ordersPausedAt;
          }
          return { ...current, ...updates };
        },
      );
    };

    socket.on('shop:settings', handler);
    return () => {
      socket.off('shop:settings', handler);
    };
  }, [queryClient, shopId]);

  return {
    profile,
    isLoading,
    isFetching,
    isSaving: saveMutation.isPending,
    isUpdatingOrderIntake: orderIntakeMutation.isPending,
    isSavingTaxDelivery: taxDeliveryMutation.isPending,
    error: error instanceof Error ? error.message : null,
    refetch: fetchProfile,
    saveProfile,
    updateOrderIntake,
    saveTaxDelivery,
  };
}
