import { useQuery } from '@tanstack/react-query';
import { reportsService } from '@/src/features/reports/services/reportsService';

export function useReports() {
  return useQuery({
    queryKey: ['reports'],
    queryFn: () => reportsService.listReports(),
    staleTime: 5 * 60 * 1000,
  });
}
