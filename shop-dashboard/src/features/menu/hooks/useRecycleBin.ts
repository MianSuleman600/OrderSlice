import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { itemService } from '../services/itemService';
import { useShop } from '@/src/features/auth/hooks/useShop';
import { toast } from 'sonner';
import { AxiosError } from 'axios';

interface ApiErrorResponse {
  message?: string;
}

export function useRecycleBin() {
  const { shop } = useShop();
  const queryClient = useQueryClient();

  const recycleBinKey = ['menu-items-deleted', shop?.id];
  const menuItemsKey = ['menu-items', shop?.id];
  const categoriesKey = ['categories', shop?.id];

  const { data: deletedItems = [], isLoading } = useQuery({
    queryKey: recycleBinKey,
    queryFn: () => itemService.getDeletedMenuItems(),
    enabled: !!shop?.id,
    staleTime: 0,
  });

  const restoreMutation = useMutation({
    mutationFn: (menuItemId: string) => itemService.restoreMenuItem(menuItemId),
    onSuccess: () => {
      toast.success('Menu item restored');
      queryClient.invalidateQueries({ queryKey: recycleBinKey });
      queryClient.invalidateQueries({ queryKey: menuItemsKey });
      queryClient.invalidateQueries({ queryKey: categoriesKey });
    },
    onError: (err: AxiosError<ApiErrorResponse>) => {
      toast.error(err.response?.data?.message ?? err.message ?? 'Failed to restore item');
    },
  });

  return {
    deletedItems,
    isLoading,
    restoreItem: restoreMutation.mutate,
    isRestoring: restoreMutation.isPending,
    restoringId: restoreMutation.variables,
  };
}
