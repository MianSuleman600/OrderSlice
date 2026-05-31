'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  settingsService,
  OwnerProfile,
  OwnerSettings,
  ChangePasswordPayload,
} from '../services/settingsService';

const STALE_TIME = 10 * 60 * 1000; // 10 minutes

/**
 * Hook to fetch and manage owner profile
 */
export function useOwnerProfile() {
  const queryClient = useQueryClient();

  const {
    data: profile,
    isLoading,
    error,
  } = useQuery({
    queryKey: ['owner-profile'],
    queryFn: () => settingsService.getProfile(),
    staleTime: STALE_TIME,
  });

  const updateMutation = useMutation({
    mutationFn: (data: Partial<OwnerProfile>) => settingsService.updateProfile(data),
    onSuccess: (updated) => {
      queryClient.setQueryData(['owner-profile'], updated);
      toast.success('Profile updated successfully');
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to update profile');
    },
  });

  return {
    profile,
    isLoading,
    error: error?.message,
    updateProfile: updateMutation.mutate,
    updateProfileAsync: updateMutation.mutateAsync,
    isUpdating: updateMutation.isPending,
  };
}

/**
 * Hook to fetch and manage owner settings
 */
export function useOwnerSettings() {
  const queryClient = useQueryClient();

  const {
    data: settings,
    isLoading,
    error,
  } = useQuery({
    queryKey: ['owner-settings'],
    queryFn: () => settingsService.getSettings(),
    staleTime: STALE_TIME,
  });

  const updateMutation = useMutation({
    mutationFn: (data: Partial<OwnerSettings>) => settingsService.updateSettings(data),
    onSuccess: (updated) => {
      queryClient.setQueryData(['owner-settings'], updated);
      toast.success('Settings updated');
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to update settings');
    },
  });

  return {
    settings,
    isLoading,
    error: error?.message,
    updateSettings: updateMutation.mutate,
    updateSettingsAsync: updateMutation.mutateAsync,
    isUpdating: updateMutation.isPending,
  };
}

/**
 * Hook to change password
 */
export function useChangePassword() {
  return useMutation({
    mutationFn: (payload: ChangePasswordPayload) => settingsService.changePassword(payload),
    onSuccess: () => {
      toast.success('Password changed successfully');
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to change password');
    },
  });
}

/**
 * Hook to manage notification preferences
 */
export function useNotificationPreferences() {
  const queryClient = useQueryClient();

  const {
    data: preferences,
    isLoading,
    error,
  } = useQuery({
    queryKey: ['notification-preferences'],
    queryFn: () => settingsService.getNotificationPreferences(),
    staleTime: STALE_TIME,
  });

  const updateMutation = useMutation({
    mutationFn: (data: any) => settingsService.updateNotificationPreferences(data),
    onSuccess: (updated) => {
      queryClient.setQueryData(['notification-preferences'], updated);
      toast.success('Notification preferences updated');
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to update preferences');
    },
  });

  return {
    preferences,
    isLoading,
    error: error?.message,
    updatePreferences: updateMutation.mutate,
    updatePreferencesAsync: updateMutation.mutateAsync,
    isUpdating: updateMutation.isPending,
  };
}

/**
 * Hook for password reset request
 */
export function usePasswordReset() {
  return useMutation({
    mutationFn: (email: string) => settingsService.requestPasswordReset(email),
    onSuccess: () => {
      toast.success('Password reset email sent');
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Failed to send reset email');
    },
  });
}
