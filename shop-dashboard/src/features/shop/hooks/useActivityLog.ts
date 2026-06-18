import { useQuery } from '@tanstack/react-query';
import { activityService } from '../services/activityService';
import { useShop } from '@/src/features/auth/hooks/useShop';

export function useActivityLog(limit = 30) {
  const { shop } = useShop();

  return useQuery({
    queryKey: ['shop-activity', shop?.id, limit],
    queryFn: () => activityService.getActivityLog(limit),
    enabled: !!shop?.id,
    staleTime: 60_000,
    refetchOnWindowFocus: false,
    retry: false,
  });
}
