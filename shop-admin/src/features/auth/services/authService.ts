import type { AdminAccess } from '@/lib/adminAccess';
import { adminApi } from '@/lib/api';

export type AdminAuthUser = {
  id: string;
  email: string | null;
  role: 'admin';
  adminAccess?: AdminAccess;
  fullName: string | null;
  emailVerified: boolean;
};

export type AdminLoginPayload = {
  email: string;
  password: string;
};

export type AdminChangePasswordPayload = {
  oldPassword: string;
  newPassword: string;
};

export type AdminForgotPasswordPayload = {
  email: string;
};

export type AdminResetPasswordPayload = {
  accessToken: string;
  newPassword: string;
};

export type AdminMfa =
  | { required: true; mode: 'challenge'; factors: { id: string; label: string }[] }
  | { required: true; mode: 'enroll'; factorId: string; qrCode: string; secret: string };

type LoginResponse = { success: true; data: { mfa: AdminMfa } };
type MeResponse = { success: true; data: { user: AdminAuthUser } };
type MessageResponse = { success: true; message: string };

export const authService = {
  login: async (payload: AdminLoginPayload): Promise<AdminMfa> => {
    const response = await adminApi.post<LoginResponse>('/auth/login', payload);
    return response.data.data.mfa;
  },

  verifyMfa: async (payload: { code: string; factorId?: string }): Promise<AdminAuthUser> => {
    const response = await adminApi.post<MeResponse>('/auth/mfa/verify', payload);
    return response.data.data.user;
  },

  recordActivity: () => adminApi.post('/auth/activity'),

  fetchAuthUser: async (): Promise<AdminAuthUser> => {
    const response = await adminApi.get<MeResponse>('/auth/me');
    return response.data.data.user;
  },

  logout: async (scope: 'local' | 'global' = 'local'): Promise<string> => {
    const response = await adminApi.post<MessageResponse>(`/auth/logout?scope=${scope}`);
    return response.data.message;
  },

  changePassword: async (payload: AdminChangePasswordPayload): Promise<string> => {
    const response = await adminApi.post<MessageResponse>('/auth/change-password', payload);
    return response.data.message;
  },

  forgotPassword: async (payload: AdminForgotPasswordPayload): Promise<string> => {
    const response = await adminApi.post<MessageResponse>('/auth/forgot-password', payload);
    return response.data.message;
  },

  resetPassword: async (payload: AdminResetPasswordPayload): Promise<string> => {
    const response = await adminApi.post<MessageResponse>('/auth/reset-password', payload);
    return response.data.message;
  },
};
