'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { type AdminAuthUser } from '@/features/auth/services/authService';
import { ADMIN_SESSION_QUERY_KEY } from '@/hooks/useAdminAuth';
import { apiGet, apiPut, extractApiError } from '@/lib/api';
import { type ProfileData } from '@/types/profile';
import { toast } from 'react-hot-toast';

type UpdateProfilePayload = ProfileData & {
  bannerUrl?: string;
};

export function useProfile() {
  return useQuery<ProfileData>({
    queryKey: ['profile'],
    queryFn: () => apiGet<ProfileData>('/profile'),
    staleTime: 10 * 60 * 1000,
  });
}

export function useUpdateProfile() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (profileData: UpdateProfilePayload) =>
      apiPut<ProfileData>('/profile', profileData),
    onSuccess: (data) => {
      toast.success('Profile updated successfully');
      queryClient.invalidateQueries({ queryKey: ['profile'] });
      queryClient.setQueryData(ADMIN_SESSION_QUERY_KEY, (current: AdminAuthUser | undefined) => current ? {
        ...current,
        fullName: data.fullName ?? current.fullName,
        email: data.email ?? current.email,
      } : current);
    },
    onError: (error) => {
      toast.error(extractApiError(error));
    },
  });
}
