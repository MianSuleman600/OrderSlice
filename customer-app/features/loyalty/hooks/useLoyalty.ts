'use client';

import { useQuery } from '@tanstack/react-query';
import { loyaltyApi } from '../api/loyaltyApi';
import { useCustomer } from '@/features/auth/hooks/useCustomer';

export function useLoyaltyBalance(shopId?: string) {
  const { isAuthenticated } = useCustomer();
  return useQuery({
    queryKey: ['loyalty-balance', shopId],
    queryFn: () => loyaltyApi.getBalance(shopId!),
    enabled: isAuthenticated && !!shopId,
    staleTime: 60_000,
  });
}
