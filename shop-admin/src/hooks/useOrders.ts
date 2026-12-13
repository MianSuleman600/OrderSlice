'use client';

import { useQuery } from '@tanstack/react-query';
import { apiGet } from '@/lib/api';
import type { AdminOrder } from '@/types/api';

type AdminOrdersResponse = {
  orders: AdminOrder[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
  statusCounts: Record<string, number>;
  completedGmv: number;
};

export function useAdminOrders(params?: {
  page?: number;
  limit?: number;
  status?: string;
  search?: string;
  dateFrom?: string;
  dateTo?: string;
}) {
  return useQuery<AdminOrdersResponse>({
    queryKey: ['admin-orders', params],
    queryFn: () => apiGet<AdminOrdersResponse>('/orders', params),
    staleTime: 60 * 1000,
  });
}
