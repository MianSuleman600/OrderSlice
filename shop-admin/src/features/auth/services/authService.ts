import { adminApi } from '@/lib/api';

export type AdminAuthUser = {
  id: string;
  email: string | null;
  role: 'admin';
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

type LoginResponse = { success: true; message: string; data: { user: AdminAuthUser } };
type MeResponse = { success: true; data: { user: AdminAuthUser } };
type MessageResponse = { success: true; message: string };

export const authService = {
  login: async (payload: AdminLoginPayload): Promise<AdminAuthUser> => {
    const response = await adminApi.post<LoginResponse>('/auth/login', payload);
    return response.data.data.user;
  },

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
