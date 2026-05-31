"use client";

import { useQuery, useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { useEffect } from 'react';
import { dashboardService } from '../services/dashboardService';
import { MetricsSchema, GraphSchema, AlertsSchema } from '../schemas/dashboardSchemas';
import { z } from 'zod';

// ✅ PROPER ERROR TYPE - No more `any`
type ApiError = {
  status?: number;
  message?: string;
};

export type DashboardReturn = {
  metrics: z.infer<typeof MetricsSchema>;
  graph: z.infer<typeof GraphSchema> | undefined;
  alerts: z.infer<typeof AlertsSchema> | undefined;
  alertsList: Array<z.infer<typeof AlertsSchema>['alerts'][number]>;
  isLoading: boolean;
  isFetching: boolean;
  error: unknown | null;
  refresh: () => Promise<void>;
};

export function useDashboard(): DashboardReturn {
  const queryClient = useQueryClient();

  // ✅ FIXED: Proper error typing + 404 handling
  const metrics = useSuspenseQuery({
    queryKey: ['dashboard', 'metrics'],
    queryFn: () => dashboardService.getMetrics(),
    staleTime: 30_000,
    gcTime: 5 * 60_000,
    retry: (failureCount, error: unknown): boolean => {
      // ✅ Type-safe 404 check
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
      // ✅ Type-safe 404 check
      const apiError = error as ApiError;
      if (apiError.status === 404) return false;
      return failureCount < 1;
    },
    enabled: false, // ✅ DISABLE until backend ready
  });

  const alerts = useQuery({
    queryKey: ['dashboard', 'alerts'],
    queryFn: () => dashboardService.getAlerts(),
    staleTime: 30_000,
    refetchInterval: false, // ✅ DISABLE polling until backend ready
    retry: (failureCount, error: unknown): boolean => {
      // ✅ Type-safe 404 check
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
    alerts: alerts.data,
    alertsList: alerts.data?.alerts ?? [],
    
    isLoading: graph.isLoading || alerts.isLoading,
    isFetching: graph.isFetching || alerts.isFetching || metrics.isFetching,
    error: graph.error || alerts.error || metrics.error,
    
    refresh: () => queryClient.invalidateQueries({ queryKey: ['dashboard'] }),
  };
}
