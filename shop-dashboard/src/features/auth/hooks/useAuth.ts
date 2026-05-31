// frontend/src/features/auth/hooks/useAuth.ts
//
// All auth MUTATIONS for the owner portal.
//
// Design rules:
//   • mutationFn from authService
//   • onSuccess: toast + cache invalidation / redirect
//   • onError:   toast with backend message
//   • Expose both .mutate (fire-and-forget) and .mutateAsync (await in form)

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter }                   from "next/navigation";
import toast                           from "react-hot-toast";
import {
  authService,
  type LoginPayload,
  type RegisterOwnerPayload,
  type ForgotPasswordPayload,
  type ChangePasswordPayload,
  type ResetPasswordPayload,
} from "../services/authService";

export function useAuth() {
  const queryClient = useQueryClient();
  const router      = useRouter();

  // ── LOGIN ──────────────────────────────────────────────────────────────────

  const loginMutation = useMutation({
    mutationFn: (data: LoginPayload) => authService.login(data),
    onSuccess: (user) => {
      // Seed the cache immediately so useShop doesn't need a round-trip
      queryClient.setQueryData(["auth-user"], user);
      toast.success(`Welcome back, ${user.fullName ?? "Owner"}!`);
      router.push("/dashboard");
    },
    onError: (error: Error) => {
      toast.error(error.message || "Sign in failed. Please check your credentials.");
    },
  });

  // ── REGISTER (invite-only) ─────────────────────────────────────────────────

  const registerMutation = useMutation({
    mutationFn: (data: RegisterOwnerPayload) => authService.register(data),
    onSuccess: () => {
      toast.success("Account created. Please sign in to continue.");
      router.push("/login");
    },
    onError: (error: Error) => {
      toast.error(error.message || "Registration failed.");
    },
  });

  // ── LOGOUT ─────────────────────────────────────────────────────────────────

  const logoutMutation = useMutation({
    mutationFn: (scope: "local" | "global" = "local") => authService.logout(scope),
    onSuccess: () => {
      // Wipe entire cache — auth + shop + menu + category all goes
      queryClient.clear();
      toast.success("Logged out successfully.");
      router.push("/login");
    },
    onError: () => {
      // Even if the server call fails, clear client state and redirect
      queryClient.clear();
      router.push("/login");
    },
  });

  // ── FORGOT PASSWORD ────────────────────────────────────────────────────────

  const forgotPasswordMutation = useMutation({
    mutationFn: (data: ForgotPasswordPayload) => authService.forgotPassword(data),
    onSuccess: (message) => {
      toast.success(message);
    },
    onError: (error: Error) => {
      toast.error(error.message || "Could not send reset email.");
    },
  });

  // ── CHANGE PASSWORD ────────────────────────────────────────────────────────

  const changePasswordMutation = useMutation({
    mutationFn: (data: ChangePasswordPayload) => authService.changePassword(data),
    onSuccess: (message) => {
      toast.success(message);
    },
    onError: (error: Error) => {
      toast.error(error.message || "Password update failed.");
    },
  });

  // ── RESET PASSWORD ─────────────────────────────────────────────────────────

  const resetPasswordMutation = useMutation({
    mutationFn: (data: ResetPasswordPayload) => authService.resetPassword(data),
    onSuccess: () => {
      toast.success("Password reset. Please sign in with your new password.");
      router.push("/login");
    },
    onError: (error: Error) => {
      toast.error(error.message || "Reset failed. The link may have expired.");
    },
  });

  // ── RETURN ─────────────────────────────────────────────────────────────────

  return {
    // Mutation triggers
    // Use .mutate()      → fire-and-forget, toast handles feedback
    // Use .mutateAsync() → await in form handlers when you need post-submit logic
    login:               loginMutation.mutate,
    loginAsync:          loginMutation.mutateAsync,
    register:            registerMutation.mutate,
    registerAsync:       registerMutation.mutateAsync,
    logout:              logoutMutation.mutate,
    logoutAsync:         logoutMutation.mutateAsync,
    forgotPassword:      forgotPasswordMutation.mutate,
    forgotPasswordAsync: forgotPasswordMutation.mutateAsync,
    changePassword:      changePasswordMutation.mutate,
    changePasswordAsync: changePasswordMutation.mutateAsync,
    resetPassword:       resetPasswordMutation.mutate,
    resetPasswordAsync:  resetPasswordMutation.mutateAsync,

    // Loading states
    isLoggingIn:         loginMutation.isPending,
    isRegistering:       registerMutation.isPending,
    isLoggingOut:        logoutMutation.isPending,
    isSendingReset:      forgotPasswordMutation.isPending,
    isChangingPassword:  changePasswordMutation.isPending,
    isResettingPassword: resetPasswordMutation.isPending,

    // Errors — for inline display beyond toasts
    loginError:          loginMutation.error,
    registerError:       registerMutation.error,
    changePasswordError: changePasswordMutation.error,
  };
}