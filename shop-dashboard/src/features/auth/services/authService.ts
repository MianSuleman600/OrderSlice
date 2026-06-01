import axios from 'axios';
import apiClient from '@/lib/apiClient';

export type AuthUser = {
  id: string;
  email: string | null;
  role: 'admin' | 'owner' | 'customer';
  fullName: string | null;
  emailVerified: boolean;
  shopId?: string;
  shopName?: string;
  customerId?: string;
  planFeatures?: {
    pushNotifications: boolean;
    onlinePayments:    boolean;
    advancedReports:   boolean;
    loyaltyProgram:    boolean;
  };
};

export type LoginPayload = {
  email: string;
  password: string;
};

export type RegisterOwnerPayload = {
  email: string;
  password: string;
  inviteToken: string;
};

export type ForgotPasswordPayload = {
  email: string;
};

export type ChangePasswordPayload = {
  oldPassword: string;
  newPassword: string;
};

export type ResetPasswordPayload = {
  accessToken: string;
  newPassword: string;
};

export type InviteVerification = {
  email: string;
  ownerName: string;
  shopName: string;
  expiresAt: string;
};

type LoginResponse = { success: true; message: string; data: { user: AuthUser } };
type MeResponse = { success: true; data: { user: AuthUser } };
type MessageResponse = { success: true; message: string };
type RegisterResponse = { success: true; message: string; data: { id: string; email: string } };

type InviteVerificationResponse = {
  success: true;
  data: InviteVerification;
};

type ApiErrorPayload = {
  message?: string;
  error?: string;
  success?: boolean;
};

const getApiErrorMessage = (error: unknown, fallback: string): string => {
  if (axios.isAxiosError<{ error?: { message?: string }; message?: string }>(error)) {
    const message = error.response?.data?.error?.message ?? error.response?.data?.message;
    if (message) return message;

    if (error.response?.status === 403) {
      return 'Access denied. Please check your account status or credentials.';
    }
  }

  if (error instanceof Error && error.message) {
    return error.message;
  }

  return fallback;
};

export const authService = {
  login: async (data: LoginPayload): Promise<AuthUser> => {
    try {
      const res = await apiClient.post<LoginResponse>('/owner/auth/login', data);
      return res.data.data.user;
    } catch (error) {
      throw new Error(getApiErrorMessage(error, 'Sign in failed. Please try again.'));
    }
  },

  register: async (data: RegisterOwnerPayload): Promise<{ id: string; email: string }> => {
    try {
      const res = await apiClient.post<RegisterResponse>('/owner/auth/register', data);
      return res.data.data;
    } catch (error) {
      throw new Error(getApiErrorMessage(error, 'Registration failed.'));
    }
  },

  verifyInvite: async (token: string): Promise<InviteVerification> => {
    const res = await fetch(`/api/invites/verify/${encodeURIComponent(token)}`, {
      method: 'GET',
      cache: 'no-store',
    });

    const payload = (await res.json().catch(() => null)) as
      | InviteVerificationResponse
      | { message?: string }
      | null;

    if (!res.ok || !payload || !('data' in payload)) {
      throw new Error(payload && 'message' in payload ? payload.message || 'Invalid invite link' : 'Invalid invite link');
    }

    return payload.data;
  },

  getMe: async (): Promise<AuthUser | null> => {
    try {
      const res = await apiClient.get<MeResponse>('/owner/auth/me');
      return res.data.data.user;
    } catch (err: unknown) {
      const status = (err as { response?: { status?: number } }).response?.status;
      if (status === 401) return null;
      throw err;
    }
  },

  logout: async (scope: 'local' | 'global' = 'local'): Promise<void> => {
    try {
      await apiClient.post(`/owner/auth/logout?scope=${scope}`);
    } catch (error) {
      throw new Error(getApiErrorMessage(error, 'Logout failed.'));
    }
  },

  forgotPassword: async (data: ForgotPasswordPayload): Promise<string> => {
    try {
      const res = await apiClient.post<MessageResponse>('/owner/auth/forgot-password', data);
      return res.data.message;
    } catch (error) {
      throw new Error(getApiErrorMessage(error, 'Could not send reset email.'));
    }
  },

  changePassword: async (data: ChangePasswordPayload): Promise<string> => {
    try {
      const res = await apiClient.post<MessageResponse>('/owner/auth/change-password', data);
      return res.data.message;
    } catch (error) {
      throw new Error(getApiErrorMessage(error, 'Password update failed.'));
    }
  },

  resetPassword: async (data: ResetPasswordPayload): Promise<string> => {
    try {
      const res = await apiClient.post<MessageResponse>('/owner/auth/reset-password', data);
      return res.data.message;
    } catch (error) {
      throw new Error(getApiErrorMessage(error, 'Reset failed.'));
    }
  },

  refresh: async (): Promise<void> => {
    try {
      await apiClient.post('/owner/auth/refresh');
    } catch (error) {
      throw new Error(getApiErrorMessage(error, 'Session refresh failed.'));
    }
  },

  fetchAuthUser: async (): Promise<AuthUser | null> => {
    return authService.getMe();
  },
};
