'use client';

import { useQuery } from '@tanstack/react-query';
import { apiGet } from '@/lib/api';
import type { FinanceHubData, SettlementStatus, SettlementRecord } from '@/types/api';

export type { FinanceHubData, SettlementStatus, SettlementRecord };

export function useAdminFinance(shopId?: string) {
  return useQuery<FinanceHubData>({
    queryKey: ['admin-finance', shopId],
    queryFn: () => apiGet<FinanceHubData>('/finance', shopId ? { shopId } : undefined),
    staleTime: 60 * 1000,
    refetchInterval: 30_000,
  });
}
