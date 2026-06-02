'use client';

import { useCallback, useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { getRealtimeSupabaseClient } from '@/lib/realtimeSupabase';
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
  // FIX: removed stale optimistic update from onMutate — the page component
  // owns the optimistic UI now via optimisticOverride state. Having two
  // places manage the same optimistic value caused them to fight each other.
  const orderIntakeMutation = useMutation({
    mutationFn: async (isAcceptingOrders: boolean) => {
      if (!shopId) throw new Error('Missing shop id');
      return shopService.updateOrderIntake(shopId, isAcceptingOrders);
    },
    onSuccess: (next) => {
      // Authoritative server value — write it into the cache so the page
      // component's useEffect clears the optimistic override.
      queryClient.setQueryData(queryKey, next);
    },
    onError: () => {
      // Invalidate so the next render reflects the real server state.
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

  // ── Realtime subscription ─────────────────────────────────────────────────
  useEffect(() => {
    if (!shopId) return;

    const supabase = getRealtimeSupabaseClient();
    if (!supabase) return;

    const channel: RealtimeChannel = supabase.channel(
      `realtime:shop:${shopId}`,
    );

    channel
      .on(
        'broadcast',
        { event: 'shop:settings_changed' },
        ({ payload }) => {
          queryClient.setQueryData<ShopProfilePayload | null>(
            buildProfileQueryKey(shopId),
            (current) => {
              if (!current) return current;

              // FIX: guard against malformed payloads. Only merge fields that
              // are actually present in the broadcast so we don't wipe valid
              // cached data with undefined values.
              const updates: Partial<ShopProfilePayload> = {};

              if (typeof payload?.isAcceptingOrders === 'boolean') {
                updates.isAcceptingOrders = payload.isAcceptingOrders;
              }
              if (
                typeof payload?.ordersPausedAt === 'string' ||
                payload?.ordersPausedAt === null
              ) {
                updates.ordersPausedAt = payload.ordersPausedAt;
              }

              return { ...current, ...updates };
            },
          );
        },
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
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