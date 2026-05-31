// src/features/menu/hooks/useCategories.ts

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  categoryService,
  UploadImageResponse,
} from '../services/categoryService';
import { CategoryFormData } from '../schemas/categorySchema';
import { Category } from '../types';
import { toast } from 'sonner';
import { useShop } from '@/src/features/auth/hooks/useShop';

export const useCategories = () => {
  const queryClient = useQueryClient();
  const { shop, isLoading: isShopLoading } = useShop();
  const queryKey = ['categories', shop?.id];

  // ─── GET ALL ─────────────────────────────────────────────────────────────
  const {
    data: categories,
    isLoading,
    error,
  } = useQuery({
    queryKey,
    queryFn: () => categoryService.getCategories(shop!.id),
    enabled: !!shop?.id,
    staleTime: 5 * 60 * 1000,
  });

  // ─── CREATE (Optimistic) ──────────────────────────────────────────────────
  const createMutation = useMutation({
    mutationFn: (data: CategoryFormData) => {
      if (!shop?.id) throw new Error('Shop not found');
      return categoryService.createCategory(shop.id, data);
    },
    onMutate: async (data) => {
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<Category[]>(queryKey);

      const optimistic: Category = {
        id: `temp-${Date.now()}`,
        shopId: shop!.id,
        name: data.name,
        description: data.description ?? null,
        imageUrl: data.imageUrl ?? null,
        isActive: data.isActive ?? true,
        sortOrder: (previous?.length ?? 0),
        itemCount: 0,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      queryClient.setQueryData<Category[]>(queryKey, [optimistic, ...(previous ?? [])]);
      return { previous };
    },
    onError: (_err, _data, context) => {
      if (context?.previous) queryClient.setQueryData(queryKey, context.previous);
      toast.error('Failed to create category');
    },
    onSuccess: () => toast.success('Category created'),
    onSettled: () => queryClient.invalidateQueries({ queryKey }),
  });

  // ─── UPDATE (Optimistic) ──────────────────────────────────────────────────
  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<CategoryFormData> }) =>
      categoryService.updateCategory(id, data),
    onMutate: async ({ id, data }) => {
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<Category[]>(queryKey);

      queryClient.setQueryData<Category[]>(queryKey, (old) =>
        (old ?? []).map((cat) =>
          cat.id === id
            ? {
                ...cat,
                ...data,
                imageUrl: data.imageUrl ?? cat.imageUrl,
                description: data.description ?? cat.description,
                updatedAt: new Date().toISOString(),
              }
            : cat
        )
      );
      return { previous };
    },
    onError: (_err, _data, context) => {
      if (context?.previous) queryClient.setQueryData(queryKey, context.previous);
      toast.error('Failed to update category');
    },
    onSuccess: () => toast.success('Category updated'),
    onSettled: () => queryClient.invalidateQueries({ queryKey }),
  });

  // ─── DELETE (Optimistic) ──────────────────────────────────────────────────
  const deleteMutation = useMutation({
    mutationFn: (categoryId: string) =>
      categoryService.deleteCategory(categoryId),
    onMutate: async (categoryId) => {
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<Category[]>(queryKey);

      queryClient.setQueryData<Category[]>(queryKey, (old) =>
        (old ?? []).filter((cat) => cat.id !== categoryId)
      );
      return { previous };
    },
    onError: (_err, _data, context) => {
      if (context?.previous) queryClient.setQueryData(queryKey, context.previous);
      toast.error('Failed to delete category');
    },
    onSuccess: () => toast.success('Category deleted'),
    onSettled: () => queryClient.invalidateQueries({ queryKey }),
  });

  // ─── UPLOAD IMAGE ─────────────────────────────────────────────────────────
  const uploadImageMutation = useMutation<UploadImageResponse, Error, File>({
    mutationFn: categoryService.uploadImage,
    onError: (error) => toast.error(error.message || 'Failed to upload image'),
  });

  return {
    // Data
    categories: categories || [],
    isLoading: isLoading || isShopLoading,
    error,

    // Mutations
    createCategory: createMutation.mutate,
    updateCategory: updateMutation.mutate,
    deleteCategory: deleteMutation.mutate,
    uploadImage: uploadImageMutation.mutateAsync,

    // Loading states
    isCreating: createMutation.isPending,
    isUpdating: updateMutation.isPending,
    isDeleting: deleteMutation.isPending,
    isUploadingImage: uploadImageMutation.isPending,
  };
};