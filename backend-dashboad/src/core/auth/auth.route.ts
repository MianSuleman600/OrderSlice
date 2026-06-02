// src/core/auth/auth.routes.ts

import { Router }               from "express";
import { asyncHandler }         from "../../utils/asyncHandler.js";
import { createAuthController } from "./auth.controller.js";
import type { UserRole }        from "./auth.types.js";
import {
  loginRateLimit,
  registerRateLimit,
  otpVerifyRateLimit,
  resendOtpRateLimit,
  forgotPasswordRateLimit,
  refreshRateLimit,
  generalAuthRateLimit,
} from "./auth.rateLimit.js";

export function createAuthRouter(role: UserRole): Router {
  const router = Router();
  const ctrl   = createAuthController(role);

  // Catch-all IP limiter applied to every auth endpoint before the
  // tighter per-endpoint limiters below.
  router.use(generalAuthRateLimit);

  router.post("/login",                loginRateLimit,          asyncHandler(ctrl.login));
  router.post("/social-login",         loginRateLimit,          asyncHandler(ctrl.socialLogin));
  router.post("/register",             registerRateLimit,       asyncHandler(ctrl.register));
  router.post("/verify-otp",           otpVerifyRateLimit,      asyncHandler(ctrl.verifyOtp));
  router.post("/resend-verification",  resendOtpRateLimit,      asyncHandler(ctrl.resendVerification));
  router.post("/refresh",              refreshRateLimit,        asyncHandler(ctrl.refresh));
  router.post("/logout",               asyncHandler(ctrl.logout));
  router.post("/forgot-password",      forgotPasswordRateLimit, asyncHandler(ctrl.forgotPassword));
  router.post("/reset-password",       forgotPasswordRateLimit, asyncHandler(ctrl.resetPassword));
  router.post("/change-password",      asyncHandler(ctrl.changePassword));
  router.get ("/me",                   asyncHandler(ctrl.getMe));

  return router;
}