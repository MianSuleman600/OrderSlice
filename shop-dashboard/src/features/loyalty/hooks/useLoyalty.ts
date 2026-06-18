import { useQuery } from '@tanstack/react-query';
import { loyaltyService } from '../services/loyaltyService';

export function useLoyaltyStats() {
  return useQuery({
    queryKey: ['loyalty-stats'],
    queryFn:  () => loyaltyService.getStats(),
    staleTime: 60 * 1000,
  });
}

export function useLoyaltyCustomers() {
  return useQuery({
    queryKey: ['loyalty-customers'],
    queryFn:  () => loyaltyService.getCustomers(),
    staleTime: 60 * 1000,
  });
}
