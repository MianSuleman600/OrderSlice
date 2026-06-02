"use client";

import { useQuery, useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { useEffect } from 'react';
import { dashboardService } from '../services/dashboardService';
import { MetricsSchema, GraphSchema } from '../schemas/dashboardSchemas';
import { z } from 'zod';

type ApiError = {
  status?: number;
  message?: string;
};

export type DashboardReturn = {
  metrics: z.infer<typeof MetricsSchema>;
  graph: z.infer<typeof GraphSchema> | undefined;
  isLoading: boolean;
  isFetching: boolean;
  error: unknown | null;
  refresh: () => Promise<void>;
};

export function useDashboard(): DashboardReturn {
  const queryClient = useQueryClient();

  const metrics = useSuspenseQuery({
    queryKey: ['dashboard', 'metrics'],
    queryFn: () => dashboardService.getMetrics(),
    staleTime: 30_000,
    gcTime: 5 * 60_000,
    retry: (failureCount, error: unknown): boolean => {
      const apiError = error as ApiError;
      if (apiError.status === 404) return false;
      return failureCount < 1;
    },
    retryDelay: 1000,
  });

  const graph = useQuery({
    queryKey: ['dashboard', 'graph'],
    queryFn: () => dashboardService.getDailyGraph(),
    staleTime: 5 * 60_000,
    gcTime: 30 * 60_000,
    retry: (failureCount, error: unknown): boolean => {
      const apiError = error as ApiError;
      if (apiError.status === 404) return false;
      return failureCount < 1;
    },
  });

  useEffect(() => {
    const callbacks = {
      onNewOrder: () => queryClient.invalidateQueries({ queryKey: ['dashboard', 'metrics'] }),
      onStockWarning: () => queryClient.invalidateQueries({ queryKey: ['dashboard', 'alerts'] }),
      onStatusChange: () => queryClient.invalidateQueries({ queryKey: ['dashboard', 'metrics'] }),
    };
    dashboardService.connectWebSocket(callbacks);
    return () => dashboardService.disconnectWebSocket();
  }, [queryClient]);

  return {
    metrics: metrics.data!,
    graph: graph.data,
    isLoading: graph.isLoading,
    isFetching: graph.isFetching || metrics.isFetching,
    error: graph.error || metrics.error,
    refresh: () => queryClient.invalidateQueries({ queryKey: ['dashboard'] }),
  };
}
