// src/core/auth/auth.routes.ts

import { Router }               from "express";
import { asyncHandler }         from "../../utils/asyncHandler.js";
import { createAuthController } from "./auth.controller.js";
import type { UserRole }        from "./auth.types.js";

export function createAuthRouter(role: UserRole): Router {
  const router = Router();
  const ctrl   = createAuthController(role);

  router.post("/login",                asyncHandler(ctrl.login));
  router.post("/social-login",         asyncHandler(ctrl.socialLogin));
  router.post("/register",             asyncHandler(ctrl.register));
  router.post("/verify-otp",           asyncHandler(ctrl.verifyOtp));           // ← NEW
  router.post("/resend-verification",  asyncHandler(ctrl.resendVerification));
  router.post("/refresh",              asyncHandler(ctrl.refresh));
  router.post("/logout",               asyncHandler(ctrl.logout));
  router.post("/forgot-password",      asyncHandler(ctrl.forgotPassword));
  router.post("/reset-password",       asyncHandler(ctrl.resetPassword));
  router.post("/change-password",      asyncHandler(ctrl.changePassword));
  router.get ("/me",                   asyncHandler(ctrl.getMe));

  return router;
}