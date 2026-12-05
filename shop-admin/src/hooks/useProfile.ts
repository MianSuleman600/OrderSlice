'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { type AdminAuthUser } from '@/features/auth/services/authService';
import { ADMIN_SESSION_QUERY_KEY } from '@/hooks/useAdminAuth';
import { adminApi, apiGet, apiPut, extractApiError } from '@/lib/api';
import { type ProfileData } from '@/types/profile';
import { toast } from 'react-hot-toast';
import { postImage, useImageUpload, type UploadResult } from '@/lib/media/useImageUpload';

type UpdateProfilePayload = Pick<ProfileData, 'fullName' | 'email' | 'phone'>;

type ProfileImageKind = 'avatar' | 'cover';

export function useProfile() {
  return useQuery<ProfileData>({
    queryKey: ['profile'],
    queryFn: () => apiGet<ProfileData>('/profile'),
    staleTime: 10 * 60 * 1000,
  });
}

export function useUploadProfileImage(kind: ProfileImageKind) {
  const queryClient = useQueryClient();

  return useImageUpload({
    folder: kind === 'avatar' ? 'avatar' : 'banners',
    send: async (file, transfer) => {
      const body = await postImage<{ data: UploadResult }>(adminApi, `/profile/${kind}`, file, transfer);
      return body.data;
    },
    onSuccess: ({ url }) => {
      void queryClient.cancelQueries({ queryKey: ['profile'], exact: true });
      const field = kind === 'avatar' ? 'avatarUrl' : 'bannerUrl';
      const profile = queryClient.setQueryData<ProfileData>(['profile'], current => current ? { ...current, [field]: url } : current);
      if (!profile) void queryClient.invalidateQueries({ queryKey: ['profile'] });
    },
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
