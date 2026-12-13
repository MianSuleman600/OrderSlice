// src/core/auth/auth.routes.ts

import { Router }               from "express";
import rateLimit from "express-rate-limit";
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
  sensitiveUserRateLimit,
  sensitiveIpRateLimit,
} from "./auth.rateLimit.js";

const guestCheckoutLimit = rateLimit({
  windowMs: 15 * 60_000,
  limit: 5,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { success: false, message: "Too many guest checkout attempts. Please try again in a few minutes." },
});

export function createAuthRouter(role: UserRole): Router {
  const router = Router();
  const ctrl   = createAuthController(role);
  if (role === "admin") router.use((_req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
  });

  // Catch-all IP limiter applied to every auth endpoint before the
  // tighter per-endpoint limiters below.
  router.use(generalAuthRateLimit);
  if (role === "customer") router.post("/guest-checkout", guestCheckoutLimit, asyncHandler(ctrl.guestCheckout));

  router.post("/login",                loginRateLimit,          asyncHandler(ctrl.login));
  if (role === "admin") {
    router.post("/mfa/verify", otpVerifyRateLimit, asyncHandler(ctrl.verifyMfa));
    router.post("/mfa/reauthenticate", otpVerifyRateLimit, asyncHandler(ctrl.reauthenticate));
    router.post("/activity", asyncHandler(ctrl.recordActivity));
  }
  router.post("/social-login",         loginRateLimit,          asyncHandler(ctrl.socialLogin));
  router.post("/register",             registerRateLimit,       asyncHandler(ctrl.register));
  router.post("/verify-otp",           otpVerifyRateLimit,      asyncHandler(ctrl.verifyOtp));
  router.post("/resend-verification",  resendOtpRateLimit,      asyncHandler(ctrl.resendVerification));
  router.post("/refresh",              refreshRateLimit,        asyncHandler(ctrl.refresh));
  router.post("/logout",               asyncHandler(ctrl.logout));
  router.post("/forgot-password",      forgotPasswordRateLimit, asyncHandler(ctrl.forgotPassword));
  router.post("/reset-password",       forgotPasswordRateLimit, asyncHandler(ctrl.resetPassword));
  router.post("/change-password",      sensitiveIpRateLimit, sensitiveUserRateLimit, asyncHandler(ctrl.changePassword));
  router.post("/set-password",         sensitiveIpRateLimit, sensitiveUserRateLimit, asyncHandler(ctrl.setPassword));
  router.get ("/me",                   asyncHandler(ctrl.getMe));

  return router;
}
