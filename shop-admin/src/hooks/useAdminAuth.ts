'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { extractApiError } from '@/lib/api';
import {
  authService,
  type AdminAuthUser,
  type AdminChangePasswordPayload,
  type AdminForgotPasswordPayload,
  type AdminLoginPayload,
  type AdminResetPasswordPayload,
} from '@/features/auth/services/authService';

export const ADMIN_SESSION_QUERY_KEY = ['admin-session'] as const;

export function useAdminSession() {
  return useQuery({
    queryKey: ADMIN_SESSION_QUERY_KEY,
    queryFn: authService.fetchAuthUser,
    retry: false,
    staleTime: 30 * 1000,
    refetchInterval: 60 * 1000,
  });
}

export function useAdminLogin() {
  return useMutation({ mutationFn: (payload: AdminLoginPayload) => authService.login(payload), gcTime: 0 });
}

export function useAdminVerifyMfa() {
  const queryClient = useQueryClient();
  const router = useRouter();

  return useMutation({
    mutationFn: authService.verifyMfa,
    onSuccess: (user: AdminAuthUser) => {
      clientClearStaffData(queryClient);
      queryClient.setQueryData(ADMIN_SESSION_QUERY_KEY, user);
      toast.success(`Welcome back, ${user.fullName ?? 'Admin'}!`);
      router.refresh();
    },
  });
}

function clientClearStaffData(client: ReturnType<typeof useQueryClient>) {
  client.removeQueries({ predicate: query => query.queryKey[0] !== ADMIN_SESSION_QUERY_KEY[0] });
}

export function useAdminLogout() {
  const queryClient = useQueryClient();
  const router = useRouter();

  return useMutation({
    mutationFn: (scope: 'local' | 'global' = 'local') => authService.logout(scope),
    onSuccess: (message) => {
      queryClient.clear();
      toast.success(message || 'Logged out successfully');
      router.refresh();
    },
    onError: () => {
      queryClient.clear();
      router.refresh();
    },
  });
}

export function useAdminChangePassword() {
  return useMutation({
    mutationFn: (payload: AdminChangePasswordPayload) => authService.changePassword(payload),
    onSuccess: (message) => {
      toast.success(message || 'Password updated successfully');
    },
    onError: (error) => {
      toast.error(extractApiError(error) || 'Password update failed.');
    },
  });
}

export function useAdminForgotPassword() {
  return useMutation({
    mutationFn: (payload: AdminForgotPasswordPayload) => authService.forgotPassword(payload),
    onSuccess: (message) => {
      toast.success(message || 'Reset email sent. Check your inbox.');
    },
    onError: (error) => {
      toast.error(extractApiError(error) || 'Could not send reset email.');
    },
  });
}

export function useAdminResetPassword() {
  return useMutation({
    mutationFn: (payload: AdminResetPasswordPayload) => authService.resetPassword(payload),
    onSuccess: (message) => {
      toast.success(message || 'Password reset successfully!');
    },
    onError: (error) => {
      toast.error(extractApiError(error) || 'Reset failed. The link may have expired.');
    },
  });
}
