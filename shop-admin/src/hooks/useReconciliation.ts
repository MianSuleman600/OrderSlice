'use client';

import { useQuery } from '@tanstack/react-query';
import { apiGet } from '@/lib/api';

export interface ReconciliationSummary {
  deliveredOrderCount: number;
  gmv: number;
  platformRevenue: number;
  netShopRevenue: number;
  paidOut: number;
  pendingAmount: number;
  pendingCount: number;
  generatedAt: string;
}

export function useReconciliation(shopId?: string) {
  return useQuery<ReconciliationSummary>({
    queryKey: ['reconciliation', shopId],
    queryFn: () => apiGet<ReconciliationSummary>('/reports/reconciliation', shopId ? { shopId } : undefined),
    staleTime: 5 * 60 * 1000,
  });
}
