import { useQuery } from '@tanstack/react-query';
import { tablesApi } from '../api/tablesApi';

export function useAvailableTables(shopId: string | undefined) {
  return useQuery({
    queryKey: ['available-tables', shopId],
    queryFn: () => tablesApi.getAvailableTables(shopId!),
    enabled: !!shopId,
    staleTime: 30 * 1000,
  });
}
