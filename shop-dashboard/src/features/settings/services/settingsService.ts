import apiClient from '@/lib/apiClient';

export interface OwnerProfile {
  id: string;
  email: string;
  fullName: string;
  phone?: string;
  avatar?: string;
  bio?: string;
  emailVerified: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface OwnerSettings {
  emailNotifications: boolean;
  smsNotifications: boolean;
  pushNotifications: boolean;
  newOrderNotifications: boolean;
  lowStockAlerts: boolean;
  dailyReportEmail: boolean;
  marketingEmails: boolean;
  theme: 'light' | 'dark' | 'auto';
  timezone: string;
  language: string;
}

export interface ChangePasswordPayload {
  oldPassword: string;
  newPassword: string;
  confirmPassword: string;
}

const DEFAULT_SETTINGS: OwnerSettings = {
  emailNotifications: true,
  smsNotifications: false,
  pushNotifications: true,
  newOrderNotifications: true,
  lowStockAlerts: true,
  dailyReportEmail: false,
  marketingEmails: false,
  theme: 'auto',
  timezone: 'UTC',
  language: 'en',
};

const unwrapData = <T,>(response: any): T => {
  if (response?.data?.data) return response.data.data;
  if (response?.data) return response.data;
  return response;
};

export const settingsService = {
  async getProfile(): Promise<OwnerProfile> {
    try {
      const response = await apiClient.get<any>('/owner/profile');
      return unwrapData<OwnerProfile>(response.data);
    } catch (error) {
      console.error('Failed to fetch profile:', error);
      throw error;
    }
  },

  async updateProfile(data: Partial<OwnerProfile>): Promise<OwnerProfile> {
    try {
      const response = await apiClient.patch<any>('/owner/profile', data);
      return unwrapData<OwnerProfile>(response.data);
    } catch (error) {
      console.error('Failed to update profile:', error);
      throw error;
    }
  },

  async getSettings(): Promise<OwnerSettings> {
    try {
      const response = await apiClient.get<any>('/owner/settings');
      return unwrapData<OwnerSettings>(response.data);
    } catch (error) {
      console.error('Failed to fetch settings:', error);
      return DEFAULT_SETTINGS;
    }
  },

  async updateSettings(data: Partial<OwnerSettings>): Promise<OwnerSettings> {
    try {
      const response = await apiClient.patch<any>('/owner/settings', data);
      return unwrapData<OwnerSettings>(response.data);
    } catch (error) {
      console.error('Failed to update settings:', error);
      throw error;
    }
  },

  async changePassword(payload: ChangePasswordPayload): Promise<{ message: string }> {
    try {
      const response = await apiClient.post<any>('/owner/change-password', {
        oldPassword: payload.oldPassword,
        newPassword: payload.newPassword,
      });

      if (!response.data.success) {
        throw new Error(response.data.message || 'Failed to change password');
      }

      return { message: response.data.message || 'Password changed successfully' };
    } catch (error) {
      console.error('Failed to change password:', error);
      throw error;
    }
  },

  async requestPasswordReset(email: string): Promise<{ message: string }> {
    try {
      const response = await apiClient.post<any>('/owner/forgot-password', { email });

      if (!response.data.success) {
        throw new Error(response.data.message || 'Failed to request password reset');
      }

      return { message: response.data.message || 'Password reset email sent' };
    } catch (error) {
      console.error('Failed to request password reset:', error);
      throw error;
    }
  },

  async getNotificationPreferences() {
    try {
      const response = await apiClient.get<any>('/owner/notification-preferences');
      return unwrapData<any>(response.data);
    } catch (error) {
      console.error('Failed to fetch notification preferences:', error);
      throw error;
    }
  },

  async updateNotificationPreferences(data: any) {
    try {
      const response = await apiClient.patch<any>('/owner/notification-preferences', data);
      return unwrapData<any>(response.data);
    } catch (error) {
      console.error('Failed to update notification preferences:', error);
      throw error;
    }
  },
};
