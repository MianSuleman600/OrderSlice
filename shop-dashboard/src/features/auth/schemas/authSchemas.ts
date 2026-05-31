// src/features/auth/schemas/authSchemas.ts
import { z } from "zod";

export const CURRENT_USER_QUERY_KEY = ["currentUser"] as const;

/* ============================================================================
   Shared Primitive Schemas (Pure Zod ✅)
============================================================================ */
export const emailSchema = z
  .string()
  .trim()
  .min(1, "Email is required")
  .email("Invalid email format");  // ✅ Pure Zod - no validateEmail needed

export const phoneSchema = z
  .string()
  .trim()
  .min(1, "Phone is required")
  .regex(/^(?:\+92|0)[3][0-9]{9}$/, "Enter valid Pakistani mobile (03XXXXXXXXX)");

export const identifierUnion = z.union([emailSchema, phoneSchema]);

export const passwordSchema = z
  .string()
  .min(8, "Password must be 8+ characters")
  .max(64, "Password too long");

export const otpSchema = z
  .string()
  .trim()
  .regex(/^\d{4,6}$/, "Enter 4-6 digit OTP");

/* ============================================================================
   Domain / API Schemas (✅ ADDED shopname)
============================================================================ */
export const managerUserSchema = z.object({
  id: z.string(),
  name: z.string(),
  shopname: z.string().min(1, "Shop name required"),  // ✅ FIXED for Header.tsx
  email: z.string().email().optional(),
  phone: z.string().optional(),
  role: z.literal("manager"),
  createdAt: z.date().or(z.string()),  // ✅ More flexible
});

export type ManagerUser = z.infer<typeof managerUserSchema>;

export type APIResponse<T = unknown> = {
  success: boolean;
  message?: string;
  data?: T;
};

/* ============================================================================
   FORM SCHEMAS (React Hook Form compatible)
============================================================================ */
export const loginSchema = z.object({
  identifier: emailSchema,
  password: passwordSchema,
});
export type LoginFormData = z.infer<typeof loginSchema>;
export type LoginPayload = z.infer<typeof loginSchema>;

export const otpFormSchema = z.object({
  otp: otpSchema,
});
export type OtpFormData = z.infer<typeof otpFormSchema>;

export const sendOTPFormSchema = z.object({
  identifier: identifierUnion,
});
export type SendOTPPayload = z.infer<typeof sendOTPFormSchema>;

export const verifyOTPSchema = z.object({
  otp: otpSchema,
});
export type VerifyOTPPayload = z.infer<typeof verifyOTPSchema> & {
  email?: string;
  phone?: string;
};

export const registerSchema = z
  .object({
    identifier: emailSchema,
    password: passwordSchema,
    confirmPassword: passwordSchema,
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: "Passwords don't match",
    path: ["confirmPassword"],
  });

export type RegisterFormData = z.infer<typeof registerSchema>;
export type RegisterPayload = Omit<RegisterFormData, "confirmPassword">;

export const forgotPasswordSchema = z
  .object({
    email: emailSchema.optional(),
    phone: phoneSchema.optional(),
  })
  .refine((d) => Boolean(d.email) !== Boolean(d.phone), {
    message: "Provide either email or phone number",
    path: ["email"],
  });

export type ForgotPasswordPayload = z.infer<typeof forgotPasswordSchema>;

export const resetPasswordSchema = z
  .object({
    otp: otpSchema,
    newPassword: passwordSchema,
    confirmNewPassword: passwordSchema,
    email: emailSchema.optional(),
    phone: phoneSchema.optional(),
  })
  .refine((d) => d.newPassword === d.confirmNewPassword, {
    message: "Passwords don't match",
    path: ["confirmNewPassword"],
  })
  .refine((d) => d.email || d.phone, {
    message: "Email or phone is required",
    path: ["email"],
  });

export type ResetPasswordFormData = z.infer<typeof resetPasswordSchema>;
export type ResetPasswordPayload = Omit<ResetPasswordFormData, "confirmNewPassword">;

export const setPasswordSchema = z.object({
  otp: otpSchema,
  newPassword: passwordSchema,
});
export type SetPasswordPayload = z.infer<typeof setPasswordSchema>;

export const changePasswordSchema = z.object({
  oldPassword: passwordSchema,
  newPassword: passwordSchema,
});
export type ChangePasswordPayload = z.infer<typeof changePasswordSchema>;
