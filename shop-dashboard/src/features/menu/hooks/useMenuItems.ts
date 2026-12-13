// src/features/menu/hooks/useMenuItems.ts

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { itemService } from '../services/itemService';
import { MenuItemFormData } from '../schemas/itemSchemas';
import { MenuItem } from '../types';
import { toast } from 'sonner';
import { useShop } from '@/src/features/auth/hooks/useShop';
import { AxiosError } from 'axios';

interface ApiErrorResponse {
  message?: string;
}

const MENU_ITEMS_STALE_TIME = 30_000;

export const useMenuItems = (categoryId?: string) => {
  const queryClient = useQueryClient();
  const { shop, isLoading: isShopLoading } = useShop();

  const itemsKey = ['menu-items', shop?.id, categoryId];
  const categoriesKey = ['categories', shop?.id];

  const { data: items, isLoading, error } = useQuery({
    queryKey: itemsKey,
    queryFn: () => itemService.getMenuItems(shop!.id, categoryId),
    enabled: !!shop?.id,
    staleTime: MENU_ITEMS_STALE_TIME,
    refetchOnWindowFocus: false,
  });

  // ─── CREATE (Optimistic) ──────────────────────────────────────────────────
  const createMutation = useMutation({
    mutationFn: (data: MenuItemFormData) => {
      if (!shop?.id) throw new Error('Shop not found');
      return itemService.createMenuItem(shop.id, data);
    },
    onMutate: async (data) => {
      await queryClient.cancelQueries({ queryKey: itemsKey });
      const previousItems = queryClient.getQueryData<MenuItem[]>(itemsKey);

      const optimistic: MenuItem = {
        id: `temp-${Date.now()}`,
        shopId: shop!.id,
        categoryId: data.categoryId,
        name: data.name,
        description: data.description ?? null,
        imageUrl: data.imageUrl ?? null,
        imageAssetId: data.imageAssetId,
        hasVariants: data.hasVariants ?? false,
        sellingPrice: data.basePrice ?? 0,
        originalPrice: data.originalBasePrice ?? null,
        displayPrepTime: data.preparationTime ?? 20,
        displayPriority: data.displayPriority ?? 0,
        isActive: data.isActive ?? true,
        itemBadge: data.isFeatured ? 'featured' : data.isBestseller ? 'bestseller' : data.isNew ? 'new' : null,
        trackInventory: data.trackInventory ?? false,
        variants: (data.variants ?? []).map((v, i) => ({
          id: `temp-variant-${i}`,
          menuItemId: `temp-${Date.now()}`,
          shopId: shop!.id,
          sizeName: v.sizeName,
          sellingPrice: v.sellingPrice,
          originalPrice: v.originalPrice ?? null,
          isAvailable: v.isAvailable ?? true,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        })),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      queryClient.setQueryData<MenuItem[]>(itemsKey, [optimistic, ...(previousItems ?? [])]);
      return { previousItems };
    },
    onError: (_err: AxiosError<ApiErrorResponse>, _data, context) => {
      if (context?.previousItems) queryClient.setQueryData(itemsKey, context.previousItems);
      const msg = _err.response?.data?.message || _err.message || 'Failed to create item';
      toast.error(msg);
    },
    onSuccess: () => toast.success('Menu item created'),
    // Single invalidation: refresh items + categories (for item count) together
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: itemsKey });
      queryClient.invalidateQueries({ queryKey: categoriesKey });
    },
  });

  // ─── UPDATE (Optimistic) ──────────────────────────────────────────────────
  const updateMutation = useMutation({
    mutationFn: async (update:
      | { id: string; data: Partial<MenuItemFormData>; visibilityOnly?: false }
      | { id: string; data: { isActive: boolean }; visibilityOnly: true }
    ) => {
      if (update.visibilityOnly) {
        await itemService.setMenuItemVisibility(update.id, update.data.isActive);
      } else {
        await itemService.updateMenuItem(update.id, update.data);
      }
    },
    onMutate: async ({ id, data }: { id: string; data: Partial<MenuItemFormData> }) => {
      await queryClient.cancelQueries({ queryKey: itemsKey });
      const previousItems = queryClient.getQueryData<MenuItem[]>(itemsKey);

      queryClient.setQueryData<MenuItem[]>(itemsKey, (old) =>
        (old ?? []).map((item) =>
          item.id === id
            ? {
                ...item,
                name: data.name ?? item.name,
                description: data.description ?? item.description,
                imageUrl: data.imageAssetId !== undefined ? data.imageUrl ?? null : item.imageUrl,
                imageAssetId: data.imageAssetId === undefined ? item.imageAssetId : data.imageAssetId,
                isActive: data.isActive ?? item.isActive,
                hasVariants: data.hasVariants ?? item.hasVariants,
                sellingPrice: data.basePrice ?? item.sellingPrice,
                originalPrice: data.originalBasePrice ?? item.originalPrice,
                displayPrepTime: data.preparationTime ?? item.displayPrepTime,
                displayPriority: data.displayPriority ?? item.displayPriority,
                itemBadge: data.isFeatured ? 'featured' : data.isBestseller ? 'bestseller' : data.isNew ? 'new' : item.itemBadge,
                updatedAt: new Date().toISOString(),
              }
            : item
        )
      );
      return { previousItems };
    },
    onError: (_err: AxiosError<ApiErrorResponse>, _data, context) => {
      if (context?.previousItems) queryClient.setQueryData(itemsKey, context.previousItems);
      const msg = _err.response?.data?.message || _err.message || 'Failed to update item';
      toast.error(msg);
    },
    onSuccess: () => toast.success('Menu item updated'),
    // Only invalidate items — update doesn't change category item count
    onSettled: () => queryClient.invalidateQueries({ queryKey: itemsKey }),
  });

  // ─── DELETE (Optimistic) ──────────────────────────────────────────────────
  const deleteMutation = useMutation({
    mutationFn: (itemId: string) => itemService.deleteMenuItem(itemId),
    onMutate: async (itemId) => {
      await queryClient.cancelQueries({ queryKey: itemsKey });
      const previousItems = queryClient.getQueryData<MenuItem[]>(itemsKey);

      queryClient.setQueryData<MenuItem[]>(itemsKey, (old) =>
        (old ?? []).filter((item) => item.id !== itemId)
      );
      return { previousItems };
    },
    onError: (_err: AxiosError<ApiErrorResponse>, _data, context) => {
      if (context?.previousItems) queryClient.setQueryData(itemsKey, context.previousItems);
      const msg = _err.response?.data?.message || _err.message || 'Failed to delete item';
      toast.error(msg);
    },
    onSuccess: () => toast.success('Menu item deleted'),
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: itemsKey });
      queryClient.invalidateQueries({ queryKey: categoriesKey });
      queryClient.invalidateQueries({ queryKey: ['menu-items-deleted', shop?.id] });
    },
  });

  return {
    items: items || [],
    isLoading: isLoading || isShopLoading,
    error,
    createItem: createMutation.mutate,
    updateItem: updateMutation.mutate,
    deleteItem: deleteMutation.mutate,
    isCreating: createMutation.isPending,
    isUpdating: updateMutation.isPending,
    isDeleting: deleteMutation.isPending,
  };
};
