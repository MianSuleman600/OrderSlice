import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useShop } from '@/src/features/auth/hooks/useShop';
import { inventoryService } from '../services/inventoryService';
import {
  InventoryItemFormData,
  InventoryItemUpdateFormData,
  MenuItemRecipeSyncFormData,
  InventoryModifierFormData,
  OrderInventoryDeductionFormData,
  RecipeFormData,
  StockAdjustmentFormData,
} from '../schemas/inventorySchemas';
import { InventoryFilters, InventoryItem, Recipe } from '../types';

const INVENTORY_STALE_TIME = 30_000;

export const useInventory = (filters?: InventoryFilters, movementItemId?: string) => {
  const queryClient = useQueryClient();
  const { shop, isLoading: isShopLoading } = useShop();

  const itemsKey = ['inventory-items', shop?.id, filters];
  const movementsKey = ['inventory-movements', shop?.id, movementItemId ?? 'all'];
  const recipesKey = ['inventory-recipes', shop?.id];
  const modifiersKey = ['inventory-modifiers', shop?.id];
  const availabilityKey = ['inventory-menu-availability', shop?.id];

  const { data: items, isLoading, error } = useQuery({
    queryKey: itemsKey,
    queryFn: () => inventoryService.getInventoryItems(shop!.id, filters),
    enabled: !!shop?.id,
    staleTime: INVENTORY_STALE_TIME,
    refetchOnWindowFocus: true,
  });

  const { data: movements, isLoading: isMovementsLoading } = useQuery({
    queryKey: movementsKey,
    queryFn: () => inventoryService.getInventoryMovements(shop!.id, movementItemId),
    enabled: !!shop?.id,
    staleTime: INVENTORY_STALE_TIME,
  });

  const { data: recipes = [], isLoading: isRecipesLoading } = useQuery({
    queryKey: recipesKey,
    queryFn: () => inventoryService.getRecipes(shop!.id),
    enabled: !!shop?.id,
    staleTime: INVENTORY_STALE_TIME,
  });

  const { data: modifiers = [], isLoading: isModifiersLoading } = useQuery({
    queryKey: modifiersKey,
    queryFn: () => inventoryService.getModifiers(shop!.id),
    enabled: !!shop?.id,
    staleTime: INVENTORY_STALE_TIME,
  });

  const { data: availability = [], isLoading: isAvailabilityLoading } = useQuery({
    queryKey: availabilityKey,
    queryFn: () => inventoryService.getMenuAvailability(shop!.id),
    enabled: !!shop?.id,
    staleTime: INVENTORY_STALE_TIME,
  });

  // ─── CREATE (Optimistic) ──────────────────────────────────────────────────
  const createMutation = useMutation({
    mutationFn: (data: InventoryItemFormData) => {
      if (!shop?.id) throw new Error('Shop not found');
      return inventoryService.createInventoryItem(shop.id, data);
    },
    onMutate: async (data) => {
      await queryClient.cancelQueries({ queryKey: itemsKey });
      const previous = queryClient.getQueryData<InventoryItem[]>(itemsKey);

      const optimistic: InventoryItem = {
        id: `temp-${Date.now()}`,
        shopId: shop!.id,
        ...data,
        reservedStock: 0,
        availableStock: data.currentStock,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      queryClient.setQueryData<InventoryItem[]>(itemsKey, [...(previous ?? []), optimistic]);
      return { previous };
    },
    onError: (_err, _data, context) => {
      if (context?.previous) queryClient.setQueryData(itemsKey, context.previous);
      toast.error('Failed to create inventory item');
    },
    onSuccess: () => toast.success('Inventory item created'),
    onSettled: () => queryClient.invalidateQueries({ queryKey: itemsKey }),
  });

  // ─── UPDATE (Optimistic) ──────────────────────────────────────────────────
  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: InventoryItemUpdateFormData }) =>
      inventoryService.updateInventoryItem(id, data),
    onMutate: async ({ id, data }) => {
      await queryClient.cancelQueries({ queryKey: itemsKey });
      const previous = queryClient.getQueryData<InventoryItem[]>(itemsKey);

      queryClient.setQueryData<InventoryItem[]>(itemsKey, (old) =>
        (old ?? []).map((item) =>
          item.id === id ? { ...item, ...data, updatedAt: new Date().toISOString() } : item
        )
      );
      return { previous };
    },
    onError: (_err, _data, context) => {
      if (context?.previous) queryClient.setQueryData(itemsKey, context.previous);
      toast.error('Failed to update inventory item');
    },
    onSuccess: () => toast.success('Inventory item updated'),
    onSettled: () => queryClient.invalidateQueries({ queryKey: itemsKey }),
  });

  // ─── ADJUST STOCK (Optimistic projection) ────────────────────────────────
  const adjustMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: StockAdjustmentFormData }) =>
      inventoryService.adjustStock(id, data),
    onMutate: async ({ id, data }) => {
      await queryClient.cancelQueries({ queryKey: itemsKey });
      const previous = queryClient.getQueryData<InventoryItem[]>(itemsKey);

      const inboundTypes = new Set(['purchase', 'return', 'transfer_in', 'adjustment']);
      const delta = inboundTypes.has(data.type) ? data.quantity : -data.quantity;

      queryClient.setQueryData<InventoryItem[]>(itemsKey, (old) =>
        (old ?? []).map((item) => {
          if (item.id !== id) return item;
          const nextStock = Math.max(0, item.currentStock + delta);
          return {
            ...item,
            currentStock: nextStock,
            availableStock: Math.max(0, nextStock - item.reservedStock),
            updatedAt: new Date().toISOString(),
          };
        })
      );
      return { previous };
    },
    onError: (_err, _data, context) => {
      if (context?.previous) queryClient.setQueryData(itemsKey, context.previous);
      toast.error('Failed to adjust stock');
    },
    onSuccess: () => toast.success('Stock adjusted'),
    // Adjust changes both items AND movements
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: itemsKey });
      queryClient.invalidateQueries({ queryKey: movementsKey });
    },
  });

  // ─── RECIPE UPSERT (Optimistic) ──────────────────────────────────────────
  const upsertRecipeMutation = useMutation({
    mutationFn: (data: RecipeFormData) => {
      if (!shop?.id) throw new Error('Shop not found');
      return inventoryService.upsertRecipe(shop.id, data);
    },
    onMutate: async (data) => {
      await queryClient.cancelQueries({ queryKey: recipesKey });
      const previous = queryClient.getQueryData<Recipe[]>(recipesKey);

      const optimisticRecipe: Recipe = {
        id: `temp-recipe-${Date.now()}`,
        shopId: shop!.id,
        menuItemId: data.menuItemId,
        variantId: data.variantId || undefined,
        yieldQuantity: data.yieldQuantity,
        prepTimeMinutes: data.prepTimeMinutes,
        instructions: data.instructions || undefined,
        internalNotes: data.internalNotes || undefined,
        isActive: data.isActive,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        ingredients: data.ingredients.map((ing, i) => ({
          id: `temp-ing-${i}`,
          recipeId: `temp-recipe-${Date.now()}`,
          ...ing,
        })),
      };

      queryClient.setQueryData<Recipe[]>(recipesKey, (old) => {
        const list = old ?? [];
        const existingIdx = list.findIndex(
          (r) => r.menuItemId === data.menuItemId && (r.variantId || '') === (data.variantId || '')
        );
        if (existingIdx >= 0) {
          const next = [...list];
          next[existingIdx] = { ...list[existingIdx], ...optimisticRecipe, id: list[existingIdx].id };
          return next;
        }
        return [...list, optimisticRecipe];
      });
      return { previous };
    },
    onError: (_err, _data, context) => {
      if (context?.previous) queryClient.setQueryData(recipesKey, context.previous);
      toast.error('Failed to save recipe');
    },
    onSuccess: () => toast.success('Recipe saved'),
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: recipesKey });
      queryClient.invalidateQueries({ queryKey: availabilityKey });
    },
  });

  // ─── SYNC MENU ITEM RECIPES ──────────────────────────────────────────────
  const syncMenuItemRecipesMutation = useMutation({
    mutationFn: (data: MenuItemRecipeSyncFormData) => {
      if (!shop?.id) throw new Error('Shop not found');
      return inventoryService.syncMenuItemRecipes(shop.id, data);
    },
    onError: (error: Error) => toast.error(error.message || 'Failed to sync item recipes'),
    onSuccess: () => toast.success('Item recipes synced'),
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: recipesKey });
      queryClient.invalidateQueries({ queryKey: availabilityKey });
    },
  });

  // ─── CREATE MODIFIER ─────────────────────────────────────────────────────
  const createModifierMutation = useMutation({
    mutationFn: (data: InventoryModifierFormData) => {
      if (!shop?.id) throw new Error('Shop not found');
      return inventoryService.createModifier(shop.id, data);
    },
    onError: (error: Error) => toast.error(error.message || 'Failed to save modifier'),
    onSuccess: () => toast.success('Modifier saved'),
    onSettled: () => queryClient.invalidateQueries({ queryKey: modifiersKey }),
  });

  // ─── DEDUCT ORDER ────────────────────────────────────────────────────────
  const deductOrderMutation = useMutation({
    mutationFn: (data: Omit<OrderInventoryDeductionFormData, 'shopId'>) => {
      if (!shop?.id) throw new Error('Shop not found');
      return inventoryService.deductInventoryForOrder({ ...data, shopId: shop.id });
    },
    onSuccess: (result) => {
      if (result.alreadyProcessed) {
        toast.message('Order already processed');
      } else if (result.applied) {
        toast.success('Inventory deducted for order');
      } else {
        toast.error(result.errors[0] || 'Failed to deduct inventory');
      }
    },
    onError: (error: Error) => toast.error(error.message || 'Failed to deduct inventory'),
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: itemsKey });
      queryClient.invalidateQueries({ queryKey: movementsKey });
      queryClient.invalidateQueries({ queryKey: availabilityKey });
    },
  });

  return {
    items: items ?? [],
    movements: movements ?? [],
    recipes,
    modifiers,
    availability,
    isLoading: isLoading || isShopLoading,
    isMovementsLoading,
    isRecipesLoading,
    isModifiersLoading,
    isAvailabilityLoading,
    error,
    createInventoryItem: createMutation.mutate,
    updateInventoryItem: updateMutation.mutate,
    adjustStock: adjustMutation.mutate,
    upsertRecipe: upsertRecipeMutation.mutate,
    syncMenuItemRecipes: syncMenuItemRecipesMutation.mutateAsync,
    createModifier: createModifierMutation.mutate,
    deductOrderInventory: deductOrderMutation.mutate,
    deductOrderInventoryAsync: deductOrderMutation.mutateAsync,
    isCreating: createMutation.isPending,
    isUpdating: updateMutation.isPending,
    isAdjusting: adjustMutation.isPending,
    isSavingRecipe: upsertRecipeMutation.isPending,
    isSyncingMenuItemRecipes: syncMenuItemRecipesMutation.isPending,
    isSavingModifier: createModifierMutation.isPending,
    isDeductingOrder: deductOrderMutation.isPending,
  };
};

export const useInventoryItems = (filters?: InventoryFilters) => {
  const { shop, isLoading: isShopLoading } = useShop();
  const { data, isLoading, error } = useQuery({
    queryKey: ['inventory-items', shop?.id, filters],
    queryFn: () => inventoryService.getInventoryItems(shop!.id, filters),
    enabled: !!shop?.id,
    staleTime: INVENTORY_STALE_TIME,
    refetchOnWindowFocus: true,
  });

  return {
    items: data ?? [],
    isLoading: isLoading || isShopLoading,
    error,
  };
};

export const useInventoryRecipes = (menuItemId?: string) => {
  const { shop, isLoading: isShopLoading } = useShop();
  const { data, isLoading, error } = useQuery({
    queryKey: ['inventory-recipes', shop?.id, menuItemId ?? 'all'],
    queryFn: () => inventoryService.getRecipes(shop!.id, menuItemId),
    enabled: !!shop?.id,
    staleTime: INVENTORY_STALE_TIME,
  });

  return {
    recipes: data ?? [],
    isLoading: isLoading || isShopLoading,
    error,
  };
};

export const useMenuAvailability = () => {
  const { shop, isLoading: isShopLoading } = useShop();
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['inventory-menu-availability', shop?.id],
    queryFn: () => inventoryService.getMenuAvailability(shop!.id),
    enabled: !!shop?.id,
    staleTime: INVENTORY_STALE_TIME,
  });

  return {
    availability: data ?? [],
    isLoading: isLoading || isShopLoading,
    error,
    refetch,
  };
};

export const useInventoryRecipeSync = () => {
  const { shop, isLoading: isShopLoading } = useShop();
  const queryClient = useQueryClient();

  const syncMutation = useMutation({
    mutationFn: (data: MenuItemRecipeSyncFormData) => {
      if (!shop?.id) throw new Error('Shop not found');
      return inventoryService.syncMenuItemRecipes(shop.id, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['inventory-recipes', shop?.id] });
      queryClient.invalidateQueries({ queryKey: ['inventory-menu-availability', shop?.id] });
      toast.success('Item recipes synced');
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to sync item recipes');
    },
  });

  return {
    syncMenuItemRecipes: syncMutation.mutateAsync,
    isSyncingMenuItemRecipes: syncMutation.isPending,
    isLoading: isShopLoading,
  };
};
