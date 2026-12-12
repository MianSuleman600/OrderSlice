// src/core/auth/auth.schema.ts

import { z } from "zod";
import { normalizePakistaniMobile } from "../../customer/addresses/deliveryAddress.js";

// ─────────────────────────────────────────────────────────────────────────────
// Shared field validators
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Strong password rule — enforced on registration and password changes.
 * Min 8 chars, must include uppercase, digit, and special character.
 *
 * Supabase (bcrypt) uses at most 72 bytes of the password and rejects longer
 * input, so the ceiling is 72 characters *and* 72 UTF-8 bytes.
 */
export const strongPassword = z
  .string()
  .min(8,                 "Password must be at least 8 characters")
  .max(72,                "Password cannot exceed 72 characters")
  .refine(
    (value) => Buffer.byteLength(value, "utf8") <= 72,
    "Password cannot exceed 72 bytes",
  )
  .regex(/[A-Z]/,         "Must contain at least one uppercase letter")
  .regex(/[a-z]/,         "Must contain at least one lowercase letter")
  .regex(/[0-9]/,         "Must contain at least one number")
  .regex(/[^A-Za-z0-9]/, "Must contain at least one special character");

const emailField = z
  .string()
  .email("Invalid email address")
  .max(254, "Email address is too long")
  .transform(v => v.toLowerCase().trim());

const otpField = z
  .string()
  .length(6,         "Verification code must be exactly 6 digits")
  .regex(/^\d{6}$/,  "Verification code must contain only digits");

// ─────────────────────────────────────────────────────────────────────────────
// All roles
// ─────────────────────────────────────────────────────────────────────────────

export const loginSchema = z.object({
  email:    emailField,
  password: z.string().min(1, "Password is required").max(72, "Password too long"),
});

/** Verify the 6-digit OTP that was emailed during registration */
export const verifyOtpSchema = z.object({
  email: emailField,
  otp:   otpField,
});

/**
 * Resend a fresh 6-digit OTP to the supplied email address.
 * Used when the previous code expired or was never received.
 */
export const resendOtpSchema = z.object({
  email: emailField,
});

export const forgotPasswordSchema = z.object({
  email: emailField,
});

export const changePasswordSchema = z
  .object({
    oldPassword: z.string().min(1, "Current password is required"),
    newPassword: strongPassword,
  })
  .refine(d => d.oldPassword !== d.newPassword, {
    message: "New password must be different from your current password",
    path:    ["newPassword"],
  });

export const resetPasswordSchema = z.object({
  accessToken: z.string().min(1, "Reset token is required"),
  newPassword: strongPassword,
});

// ─────────────────────────────────────────────────────────────────────────────
// Owner — invite-only registration
// ─────────────────────────────────────────────────────────────────────────────

export const registerOwnerSchema = z.object({
  email:       emailField,
  password:    strongPassword,
  inviteToken: z.string().min(1, "Invite token is required"),
});

// ─────────────────────────────────────────────────────────────────────────────
// Customer — self-service registration
// ─────────────────────────────────────────────────────────────────────────────

export const registerCustomerSchema = z.object({
  email:    emailField,
  password: strongPassword,
  fullName: z
    .string()
    .min(2,   "Full name must be at least 2 characters")
    .max(100, "Full name cannot exceed 100 characters")
    .regex(/^[\p{L}\p{M}'\- ]+$/u, "Full name contains invalid characters"),
  phone: z
    .string()
     .regex(/^(?:03\d{9}|\+?[1-9]\d{6,14})$/, "Invalid phone number format")
     .transform(value => normalizePakistaniMobile(value) ?? value)
    .optional(),
});

// ─────────────────────────────────────────────────────────────────────────────
// Inferred DTO types
// ─────────────────────────────────────────────────────────────────────────────

export type LoginDTO            = z.infer<typeof loginSchema>;
export type VerifyOtpDTO        = z.infer<typeof verifyOtpSchema>;
export type ResendOtpDTO        = z.infer<typeof resendOtpSchema>;
export type ForgotPasswordDTO   = z.infer<typeof forgotPasswordSchema>;
export type ChangePasswordDTO   = z.infer<typeof changePasswordSchema>;
export type ResetPasswordDTO    = z.infer<typeof resetPasswordSchema>;
export const socialLoginSchema = z.object({
  provider: z.enum(['google', 'apple']),
  accessToken: z.string().min(1, 'Access token is required'),
  refreshToken: z.string().optional(),
  email: z.string().email().optional(),
  fullName: z.string().optional(),
});

export type RegisterOwnerDTO    = z.infer<typeof registerOwnerSchema>;
export type RegisterCustomerDTO = z.infer<typeof registerCustomerSchema>;
export type SocialLoginDTO      = z.infer<typeof socialLoginSchema>;
