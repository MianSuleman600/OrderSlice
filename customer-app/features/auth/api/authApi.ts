// features/auth/api/authApi.ts

import axios from 'axios';
import apiClient from '@/lib/apiClient';
import { disconnectSocket } from '@/lib/socketClient';
import { detachPushFromSession } from '@/lib/fcm';
import type {
  AuthUser,
  LoginPayload,
  RegisterPayload,
  VerifyOtpPayload,
  ForgotPasswordPayload,
  ChangePasswordPayload,
  DeleteAccountPayload,
  LoginResponse,
  MeResponse,
  MessageResponse,
  RegisterResponse,
} from '../types';

type ApiErrorPayload = {
  message?: string;
  error?: string;
  success?: boolean;
};

const getApiErrorMessage = (error: unknown, fallback: string): string => {
  if (axios.isAxiosError<{ error?: { message?: string }; message?: string }>(error)) {
    const message = error.response?.data?.error?.message ?? error.response?.data?.message;
    if (message) return message;
    if (error.response?.status === 403)
      return 'Access denied. Please check your account status.';
  }
  if (error instanceof Error && error.message) return error.message;
  return fallback;
};

export const authApi = {
  guestCheckout: async (data: { fullName: string; phone: string }): Promise<AuthUser> => {
    const response = await apiClient.post<LoginResponse>('/auth/guest-checkout', data);
    return response.data.data.user;
  },
  login: async (data: LoginPayload): Promise<AuthUser> => {
    try {
      const res = await apiClient.post<LoginResponse>('/auth/login', data);
      return res.data.data.user;
    } catch (error) {
      throw new Error(getApiErrorMessage(error, 'Sign in failed. Please try again.'));
    }
  },

  register: async (data: RegisterPayload): Promise<{ id: string; email: string }> => {
    try {
      const res = await apiClient.post<RegisterResponse>('/auth/register', data);
      return res.data.data;
    } catch (error) {
      throw new Error(getApiErrorMessage(error, 'Registration failed.'));
    }
  },

  verifyOtp: async (data: VerifyOtpPayload): Promise<string> => {
    try {
      const res = await apiClient.post<MessageResponse>('/auth/verify-otp', data);
      return res.data.message;
    } catch (error) {
      throw new Error(getApiErrorMessage(error, 'Verification failed. Please try again.'));
    }
  },

  resendVerification: async (email: string): Promise<string> => {
    try {
      const res = await apiClient.post<MessageResponse>('/auth/resend-verification', { email });
      return res.data.message;
    } catch (error) {
      throw new Error(getApiErrorMessage(error, 'Could not resend code.'));
    }
  },

  getMe: async (): Promise<AuthUser | null> => {
    try {
      const res = await apiClient.get<MeResponse>('/auth/me');
      return res.data.data.user;
    } catch (err: unknown) {
      const status = (err as { response?: { status?: number } }).response?.status;
      if (status === 401) return null;
      throw err;
    }
  },

  logout: async (scope: 'local' | 'global' = 'global'): Promise<void> => {
    disconnectSocket();
    await detachPushFromSession();
    try {
      await apiClient.post(`/auth/logout?scope=${scope}`);
    } catch (error) {
      throw new Error(getApiErrorMessage(error, 'Logout failed.'));
    }
  },

  forgotPassword: async (data: ForgotPasswordPayload): Promise<string> => {
    try {
      const res = await apiClient.post<MessageResponse>('/auth/forgot-password', data);
      return res.data.message;
    } catch (error) {
      throw new Error(getApiErrorMessage(error, 'Could not send reset email.'));
    }
  },

  refresh: async (): Promise<void> => {
    try {
      await apiClient.post('/auth/refresh');
    } catch (error) {
      throw new Error(getApiErrorMessage(error, 'Session refresh failed.'));
    }
  },

  resetPassword: async (accessToken: string, newPassword: string): Promise<string> => {
    try {
      const res = await apiClient.post<MessageResponse>('/auth/reset-password', {
        accessToken,
        newPassword,
      });
      return res.data.message;
    } catch (error) {
      throw new Error(getApiErrorMessage(error, 'Could not reset password.'));
    }
  },

  changePassword: async (data: ChangePasswordPayload): Promise<string> => {
    try {
      const res = await apiClient.post<MessageResponse>('/auth/change-password', data);
      return res.data.message;
    } catch (error) {
      throw new Error(getApiErrorMessage(error, 'Could not update password.'));
    }
  },

  /** OAuth-only accounts: email a link that lets the customer set a password. */
  setPassword: async (): Promise<string> => {
    try {
      const res = await apiClient.post<MessageResponse>('/auth/set-password');
      return res.data.message;
    } catch (error) {
      throw new Error(getApiErrorMessage(error, 'Could not send the password setup email.'));
    }
  },

  deleteAccount: async (data: DeleteAccountPayload): Promise<void> => {
    try {
      await apiClient.delete('/users/account', { data });
    } catch (error) {
      throw new Error(getApiErrorMessage(error, 'Could not delete your account.'));
    }
  },
};
