import { useQuery } from '@tanstack/react-query';
import { paymentService } from '@/src/features/payments/services/paymentService';

export function useSubscription() {
  return useQuery({
    queryKey: ['subscription'],
    queryFn: () => paymentService.getSubscription(),
    staleTime: 60 * 1000,
  });
}

export function usePlans() {
  return useQuery({
    queryKey: ['plans'],
    queryFn: () => paymentService.getPlans(),
    staleTime: 30_000,
    refetchInterval: 30_000,
  });
}
