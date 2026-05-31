import { useQuery } from '@tanstack/react-query';
import { paymentService } from '@/src/features/payments/services/paymentService';
import type { AnalyticsData } from '@/src/features/home/types/analytics';

export function useDashboardAnalytics(days = 30) {
  return useQuery<AnalyticsData>({
    queryKey: ['dashboard-analytics', days],
    queryFn: () => paymentService.getDashboardAnalytics(days),
    staleTime: 1000 * 60 * 2,
    refetchInterval: 1000 * 60 * 5,
  });
}
