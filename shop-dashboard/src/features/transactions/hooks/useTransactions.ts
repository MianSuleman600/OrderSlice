import { useQuery } from '@tanstack/react-query';
import { transactionsService } from '@/src/features/transactions/services/transactionsService';

export function useTransactionsHub() {
  return useQuery({
    queryKey: ['transactions-hub'],
    queryFn: () => transactionsService.getTransactionsHub(),
    staleTime: 30 * 1000,
  });
}
