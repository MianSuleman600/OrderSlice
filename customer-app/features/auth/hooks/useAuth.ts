// features/auth/hooks/useAuth.ts

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { loginReturnPath } from '@/lib/loginReturnPath';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { authApi } from '../api/authApi';
import { isAuthModalOpen } from '@/lib/authModalService';
import type {
  LoginPayload,
  RegisterPayload,
  VerifyOtpPayload,
  ForgotPasswordPayload,
  ResetPasswordPayload,
} from '../types';

export function useAuth() {
  const queryClient = useQueryClient();
  const router = useRouter();

  const loginMutation = useMutation({
    mutationFn: (data: LoginPayload) => authApi.login(data),
    onSuccess: async (user) => {
      // Role guard — this is the customer app only
      if (user.role !== 'customer') {
        await authApi.logout('local').catch(() => null);
        toast.error('This account does not have customer access. Please use the correct portal.');
        return;
      }
      queryClient.setQueryData(['auth-user'], user);
      toast.success(`Welcome back, ${user.fullName ?? 'there'}!`);
      // Skip redirect when auth modal is open (modal handles success)
      if (isAuthModalOpen()) return;
      // Honour ?next= redirect if present
      if (typeof window !== 'undefined') {
        const params = new URLSearchParams(window.location.search);
        const next = params.get('next');
        if (next) {
          router.push(loginReturnPath(next, window.location.origin));
          return;
        }
      }
      router.push('/');
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Sign in failed.');
    },
  });


  const registerMutation = useMutation({
    mutationFn: (data: RegisterPayload) => authApi.register(data),
    onSuccess: (_result, variables) => {
      toast.success('Account created! Please check your email for the verification code.');
      // Skip redirect when auth modal is open (modal handles success)
      if (isAuthModalOpen()) return;
      router.push(`/verify?email=${encodeURIComponent(variables.email)}`);
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Registration failed.');
    },
  });

  const verifyOtpMutation = useMutation({
    mutationFn: (data: VerifyOtpPayload) => authApi.verifyOtp(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['auth-user'] });
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Verification failed.');
    },
  });

  const resendMutation = useMutation({
    mutationFn: (email: string) => authApi.resendVerification(email),
    onSuccess: () => {
      toast.success('Verification code resent.');
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Could not resend code.');
    },
  });

  const logoutMutation = useMutation({
    mutationFn: (scope: 'local' | 'global' = 'global') => authApi.logout(scope),
    onSuccess: () => {
      queryClient.clear();
      toast.success('Logged out successfully.');
      router.push('/login');
    },
    onError: () => {
      queryClient.clear();
      router.push('/login');
    },
  });

  const forgotPasswordMutation = useMutation({
    mutationFn: (data: ForgotPasswordPayload) => authApi.forgotPassword(data),
    onSuccess: (message) => {
      toast.success(message);
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Could not send reset email.');
    },
  });

  const resetPasswordMutation = useMutation({
    mutationFn: (data: ResetPasswordPayload) => authApi.resetPassword(data.accessToken, data.newPassword),
    onSuccess: (message) => {
      toast.success(message || 'Password reset successfully!');
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Could not reset password.');
    },
  });

  return {
    login: loginMutation.mutate,
    loginAsync: loginMutation.mutateAsync,
    register: registerMutation.mutate,
    registerAsync: registerMutation.mutateAsync,
    verifyOtp: verifyOtpMutation.mutate,
    verifyOtpAsync: verifyOtpMutation.mutateAsync,
    resendVerification: resendMutation.mutate,
    logout: logoutMutation.mutate,
    forgotPassword: forgotPasswordMutation.mutate,
    resetPassword: resetPasswordMutation.mutate,

    isLoggingIn: loginMutation.isPending,
    isRegistering: registerMutation.isPending,
    isVerifying: verifyOtpMutation.isPending,
    isResending: resendMutation.isPending,
    isLoggingOut: logoutMutation.isPending,
    isResettingPassword: resetPasswordMutation.isPending,

    loginError: loginMutation.error,
    registerError: registerMutation.error,
    verifyError: verifyOtpMutation.error,
    resetError: resetPasswordMutation.error,
    forgotPasswordError: forgotPasswordMutation.error,
  };
}
