import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { bannerService } from '../services/bannerService';
import { BannerFormData } from '../schemas/bannerSchema';
import { Banner } from '../types';
import { toast } from 'sonner';
import { useShop } from '@/src/features/auth/hooks/useShop';

const getErrorMessage = (error: unknown, fallback: string) => {
  if (typeof error !== 'object' || error === null) return fallback;
  const maybeError = error as { message?: string; response?: { data?: { message?: string } } };
  return maybeError.response?.data?.message || maybeError.message || fallback;
};

const normalizeBannerList = (payload: unknown): Banner[] => {
  if (Array.isArray(payload)) return payload as Banner[];
  if (!payload || typeof payload !== 'object') return [];

  const maybeWrapped = payload as {
    items?: Banner[];
    data?: Banner[] | { items?: Banner[] };
  };

  if (Array.isArray(maybeWrapped.items)) {
    return maybeWrapped.items;
  }

  if (Array.isArray(maybeWrapped.data)) {
    return maybeWrapped.data;
  }

  if (maybeWrapped.data && typeof maybeWrapped.data === 'object' && Array.isArray(maybeWrapped.data.items)) {
    return maybeWrapped.data.items;
  }

  return [];
};

export const useBanners = () => {
  const queryClient = useQueryClient();
  const { shop, isLoading: isShopLoading } = useShop();
  const bannersQueryKey = ['banners', shop?.id];

  const {
    data: banners,
    isLoading,
    error,
  } = useQuery({
    queryKey: bannersQueryKey,
    queryFn: async () => normalizeBannerList(await bannerService.getBanners(shop!.id)),
    enabled: !!shop?.id,
    staleTime: 3 * 60 * 1000,
  });

  const createMutation = useMutation({
    mutationFn: (data: BannerFormData) => {
      if (!shop?.id) throw new Error('Shop not found');
      return bannerService.createBanner(shop.id, data);
    },
    onSuccess: (createdBanner) => {
      queryClient.setQueryData<Banner[]>(bannersQueryKey, (current = []) => [createdBanner, ...current]);
      queryClient.invalidateQueries({ queryKey: bannersQueryKey });
      toast.success('Banner created successfully');
    },
    onError: (error: unknown) => {
      toast.error(getErrorMessage(error, 'Failed to create banner'));
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<BannerFormData> }) =>
      bannerService.updateBanner(id, data),
    onSuccess: (updatedBanner, variables) => {
      queryClient.setQueryData<Banner[]>(bannersQueryKey, (current = []) =>
        current.map((banner) =>
          banner.id === variables.id
            ? {
                ...banner,
                ...updatedBanner,
              }
            : banner
        )
      );
      queryClient.invalidateQueries({ queryKey: bannersQueryKey });
      toast.success('Banner updated successfully');
    },
    onError: (error: unknown) => {
      toast.error(getErrorMessage(error, 'Failed to update banner'));
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (bannerId: string) => bannerService.deleteBanner(bannerId),
    onSuccess: (_, bannerId) => {
      queryClient.setQueryData<Banner[]>(bannersQueryKey, (current = []) =>
        current.filter((banner) => banner.id !== bannerId)
      );
      queryClient.invalidateQueries({ queryKey: bannersQueryKey });
      toast.success('Banner deleted successfully');
    },
    onError: (error: unknown) => {
      toast.error(getErrorMessage(error, 'Failed to delete banner'));
    },
  });

  const uploadImageMutation = useMutation({
    mutationFn: (file: File) => bannerService.uploadImage(file),
    onError: (error: unknown) => {
      toast.error(getErrorMessage(error, 'Failed to upload image'));
    },
  });

  return {
    banners: banners || [],
    isLoading: isLoading || isShopLoading,
    error,
    createBanner: createMutation.mutate,
    updateBanner: updateMutation.mutate,
    deleteBanner: deleteMutation.mutate,
    uploadImage: uploadImageMutation.mutateAsync,
    isCreating: createMutation.isPending,
    isUpdating: updateMutation.isPending,
    isDeleting: deleteMutation.isPending,
    isUploadingImage: uploadImageMutation.isPending,
  };
};
