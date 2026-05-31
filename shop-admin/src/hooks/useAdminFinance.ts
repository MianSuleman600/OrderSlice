'use client';

import { useQuery } from '@tanstack/react-query';
import { apiGet } from '@/lib/api';
import type { FinanceHubData, SettlementStatus, SettlementRecord } from '@/types/api';

export type { FinanceHubData, SettlementStatus, SettlementRecord };

export function useAdminFinance() {
  return useQuery<FinanceHubData>({
    queryKey: ['admin-finance'],
    queryFn: () => apiGet<FinanceHubData>('/finance'),
    staleTime: 60 * 1000,
  });
}
