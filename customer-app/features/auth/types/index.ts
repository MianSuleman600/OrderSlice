// features/auth/types/index.ts
import type { ImageData } from "@/src/components/media/AppImage";

export type LoyaltySummary = {
  pointsBalance: number;
  tier?: string | null;
  shopId?: string | null;
  shopName?: string | null;
};

export type AuthUser = {
  id: string;
  email: string | null;
  role: 'admin' | 'owner' | 'customer';
  fullName: string | null;
  emailVerified: boolean;
  isGuest?: boolean;
  customerId?: string;
  phone?: string | null;
  avatarUrl?: string | null;
  avatar?: ImageData;
  loyalty?: LoyaltySummary | null;

  // Backward-compatible optional aliases if backend uses flat keys.
  loyaltyPoints?: number;
  pointsBalance?: number;
  points?: number;

  /** False for OAuth-only accounts (e.g. Google) with no password. */
  hasPassword?: boolean;
};

export type LoginPayload = {
  email: string;
  password: string;
};

export type RegisterPayload = {
  email: string;
  password: string;
  fullName: string;
  phone?: string;
};

export type VerifyOtpPayload = {
  email: string;
  otp: string;
};

export type ForgotPasswordPayload = {
  email: string;
};

export type ResetPasswordPayload = {
  accessToken: string;
  newPassword: string;
  confirmPassword?: string;
};

export type ChangePasswordPayload = {
  oldPassword: string;
  newPassword: string;
};

export type DeleteAccountPayload = {
  password?: string;
  confirm: string;
};

type LoginResponse = { success: true; message: string; data: { user: AuthUser } };
type MeResponse = { success: true; data: { user: AuthUser } };
type MessageResponse = { success: true; message: string };
type RegisterResponse = { success: true; message: string; data: { id: string; email: string } };

export type {
  LoginResponse,
  MeResponse,
  MessageResponse,
  RegisterResponse,
};
