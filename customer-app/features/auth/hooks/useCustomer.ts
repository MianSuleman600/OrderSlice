// features/auth/hooks/useCustomer.ts

import { useQuery } from '@tanstack/react-query';
import { authApi } from '../api/authApi';
import type { AuthUser } from '../types';

export function useCustomer() {
  const query = useQuery<AuthUser | null>({
    queryKey: ['auth-user'],
    queryFn: authApi.getMe,
    staleTime: 1000 * 60 * 5,
    retry: false,
    refetchOnWindowFocus: false,
  });

  return {
    user: query.data ?? null,
    customer: query.data ?? null,
    isLoading: query.isLoading,
    isAuthenticated: !!query.data,
    refetch: query.refetch,
  };
}
