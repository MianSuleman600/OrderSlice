// features/schemas/validation.ts
// Common Zod validation schemas for frontend forms

import { z } from 'zod';

export const emailSchema = z
  .string()
  .min(1, 'Email is required')
  .email('Invalid email address')
  .max(254, 'Email is too long')
  .transform((v) => v.toLowerCase().trim());

export const passwordSchema = z
  .string()
  .min(1, 'Password is required')
  .min(8, 'Password must be at least 8 characters')
  .max(128, 'Password is too long');

export const strongPasswordSchema = z
  .string()
  .min(1, 'Password is required')
  .min(8, 'Password must be at least 8 characters')
  .max(128, 'Password is too long')
  .regex(/[A-Z]/, 'Must contain at least one uppercase letter')
  .regex(/[a-z]/, 'Must contain at least one lowercase letter')
  .regex(/[0-9]/, 'Must contain at least one number')
  .regex(/[^A-Za-z0-9]/, 'Must contain at least one special character');

export const phoneSchema = z
  .string()
  .regex(/^\+?[1-9]\d{6,14}$/, 'Invalid phone number format')
  .optional();

export const fullNameSchema = z
  .string()
  .min(2, 'Name must be at least 2 characters')
  .max(100, 'Name is too long')
  .regex(/^[\p{L}\p{M}'\- ]+$/u, 'Name contains invalid characters');

export const otpSchema = z
  .string()
  .length(6, 'Verification code must be 6 digits')
  .regex(/^\d{6}$/, 'Verification code must contain only digits');

// ─── Combined Schemas ────────────────────────────────────────────────────────────

export const loginSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
});

export const registerSchema = z.object({
  email: emailSchema,
  password: strongPasswordSchema,
  fullName: fullNameSchema,
  phone: phoneSchema,
});

export const verifyOtpSchema = z.object({
  email: emailSchema,
  otp: otpSchema,
});

export const resendOtpSchema = z.object({
  email: emailSchema,
});

export const forgotPasswordSchema = z.object({
  email: emailSchema,
});

export const resetPasswordSchema = z.object({
  accessToken: z.string().min(1, 'Reset token is required'),
  newPassword: strongPasswordSchema,
  confirmPassword: strongPasswordSchema,
}).refine((data) => data.newPassword === data.confirmPassword, {
  message: 'Passwords do not match',
  path: ['confirmPassword'],
});

export const addressSchema = z.object({
  label: z.string().min(1, 'Label is required').max(50, 'Label is too long'),
  addressLine1: z.string().min(1, 'Address is required').max(200, 'Address is too long'),
  addressLine2: z.string().max(200, 'Address line 2 is too long').optional(),
  city: z.string().min(1, 'City is required').max(100, 'City is too long'),
  latitude: z.number().optional(),
  longitude: z.number().optional(),
  isDefault: z.boolean().optional(),
});

export const orderSchema = z.object({
  addressId: z.string().optional(),
  orderType: z.enum(['delivery', 'takeaway', 'dine_in', 'online']),
  paymentType: z.enum(['cash', 'card', 'online']).optional(),
  tableNumber: z.string().optional(),
  notes: z.string().max(400, 'Notes are too long').optional(),
});

export const cartItemSchema = z.object({
  shopId: z.string().min(1, 'Shop is required'),
  menuItemId: z.string().min(1, 'Menu item is required'),
  variantId: z.string().optional(),
  name: z.string().min(1, 'Item name is required'),
  sizeName: z.string().optional(),
  unitPrice: z.number().positive('Price must be positive'),
  quantity: z.number().int().min(1, 'Quantity must be at least 1').max(20, 'Maximum quantity is 20'),
  notes: z.string().max(200, 'Notes are too long').optional(),
});

// ─── Type Exports ────────────────────────────────────────────────────────────────

export type LoginInput = z.infer<typeof loginSchema>;
export type RegisterInput = z.infer<typeof registerSchema>;
export type VerifyOtpInput = z.infer<typeof verifyOtpSchema>;
export type ResendOtpInput = z.infer<typeof resendOtpSchema>;
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
export type AddressInput = z.infer<typeof addressSchema>;
export type OrderInput = z.infer<typeof orderSchema>;
export type CartItemInput = z.infer<typeof cartItemSchema>;