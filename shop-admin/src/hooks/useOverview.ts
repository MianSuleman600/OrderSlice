'use client';

import { useQuery } from '@tanstack/react-query';
import { apiGet } from '@/lib/api';
import type { OverviewData, IncomeChartPoint } from '@/types/api';

export type { OverviewData, IncomeChartPoint };
export type { OverviewAlert, ShopHealthRow } from '@/types/api';

export function useOverview() {
  return useQuery<OverviewData>({
    queryKey: ['overview'],
    queryFn: () => apiGet<OverviewData>('/overview'),
    staleTime: 60 * 1000,
  });
}

export function useIncomeChart() {
  return useQuery<IncomeChartPoint[]>({
    queryKey: ['income-chart'],
    queryFn: () => apiGet<IncomeChartPoint[]>('/overview/income-chart'),
    staleTime: 30 * 60 * 1000,
  });
}
