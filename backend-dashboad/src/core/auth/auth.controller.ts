// src/core/auth/auth.controller.ts

import type { Request, Response } from "express";
import * as AuthService from "./auth.service.js";
import { AppError } from "../../utils/AppError.js";
import { zodParse } from "../../utils/zodParse.js";
import { requestContext } from "./auth.audit.js";
import { env } from "../../config/env.js";
import type { UserRole } from "./auth.types.js";
import { createGuestSession, GUEST_SESSION_TTL, guestCheckoutSchema, isGuestToken, resolveGuestPrincipal, revokeGuestSession } from "./guestCustomer.js";
import {
  loginSchema,
  registerOwnerSchema,
  registerCustomerSchema,
  forgotPasswordSchema,
  changePasswordSchema,
  resetPasswordSchema,
  verifyOtpSchema,
  resendOtpSchema,
  socialLoginSchema,
} from "./auth.schema.js";

const COOKIE_BASE = {
  httpOnly: true,
  secure: env.isProd,
  sameSite: (env.isProd ? "none" : "lax") as "none" | "lax",
  path: "/",
} as const;

const TTL_ACCESS_MS = 7 * 24 * 60 * 60 * 1_000;
const TTL_REFRESH_MS = 30 * 24 * 60 * 60 * 1_000;

const ACCESS_COOKIE_BY_ROLE: Record<UserRole, string> = {
  admin: "admin_access_token",
  owner: "owner_access_token",
  customer: "customer_access_token",
};

const REFRESH_COOKIE_BY_ROLE: Record<UserRole, string> = {
  admin: "admin_refresh_token",
  owner: "owner_refresh_token",
  customer: "customer_refresh_token",
};

function readAccessCookie(req: Request, role: UserRole): string | undefined {
  return req.cookies?.[ACCESS_COOKIE_BY_ROLE[role]] as string | undefined;
}

function readRefreshCookie(req: Request, role: UserRole): string | undefined {
  return req.cookies?.[REFRESH_COOKIE_BY_ROLE[role]] as string | undefined;
}

function setTokenCookies(res: Response, role: UserRole, access: string, refresh: string): void {
  // Clear legacy/shared cookies to avoid cross-app role collisions on localhost.
  res.clearCookie("access_token", { ...COOKIE_BASE });
  res.clearCookie("refresh_token", { ...COOKIE_BASE });

  res.cookie(ACCESS_COOKIE_BY_ROLE[role], access, { ...COOKIE_BASE, maxAge: TTL_ACCESS_MS });
  res.cookie(REFRESH_COOKIE_BY_ROLE[role], refresh, { ...COOKIE_BASE, maxAge: TTL_REFRESH_MS });
}

export function clearTokenCookies(res: Response, role: UserRole): void {
  res.clearCookie(ACCESS_COOKIE_BY_ROLE[role], { ...COOKIE_BASE });
  res.clearCookie(REFRESH_COOKIE_BY_ROLE[role], { ...COOKIE_BASE });

  // Also clear legacy/shared cookies during migration.
  res.clearCookie("access_token", { ...COOKIE_BASE });
  res.clearCookie("refresh_token", { ...COOKIE_BASE });
}

export function createAuthController(role: UserRole) {
  const guestCheckout = async (req: Request, res: Response): Promise<Response> => {
    if (role !== "customer") throw new AppError("Forbidden", 403);
    const input = zodParse(guestCheckoutSchema, req.body);
    const currentToken = readAccessCookie(req, role);
    if (currentToken) {
      try {
        const current = isGuestToken(currentToken)
          ? await resolveGuestPrincipal(currentToken)
          : await AuthService.getAuthUser(currentToken, role);
        if (current.isGuest) return res.json({ success: true, data: { user: current } });
        throw new AppError("You already have a signed-in account", 409);
      } catch (error) {
        if (!(error instanceof AppError) || error.statusCode !== 401) throw error;
      }
    }
    const { user, token } = await createGuestSession(input);
    res.clearCookie(REFRESH_COOKIE_BY_ROLE.customer, COOKIE_BASE);
    res.cookie(ACCESS_COOKIE_BY_ROLE.customer, token, { ...COOKIE_BASE, maxAge: GUEST_SESSION_TTL });
    return res.status(201).json({ success: true, data: { user } });
  };

  const login = async (req: Request, res: Response): Promise<Response> => {
    const body = zodParse(loginSchema, req.body);
    const result = await AuthService.login(body, role, requestContext(req));

    setTokenCookies(res, role, result.accessToken, result.refreshToken);

    return res.status(200).json({
      success: true,
      message: "Logged in successfully",
      data: { user: result.user },
    });
  };

  const register = async (req: Request, res: Response): Promise<Response> => {
    if (role === "admin") {
      throw new AppError("Admin accounts cannot be self-registered", 403);
    }

    if (role === "owner") {
      const body = zodParse(registerOwnerSchema, req.body);
      const result = await AuthService.registerOwner(body, requestContext(req));

      return res.status(201).json({
        success: true,
        message: "Account created successfully. You may now sign in.",
        data: result,
      });
    }

    const body = zodParse(registerCustomerSchema, req.body);
    const result = await AuthService.registerCustomer(body, requestContext(req));

    return res.status(201).json({
      success: true,
      message: "Account created successfully. A 6-digit verification code has been sent to your email.",
      data: result,
    });
  };

  const socialLogin = async (req: Request, res: Response): Promise<Response> => {
    const body = zodParse(socialLoginSchema, req.body);
    const result = await AuthService.socialLogin(body, requestContext(req));

    setTokenCookies(res, role, result.accessToken, result.refreshToken);

    return res.status(200).json({
      success: true,
      message: "Signed in successfully",
      data: { user: result.user },
    });
  };

  const verifyOtp = async (req: Request, res: Response): Promise<Response> => {
    if (role !== "customer") {
      throw new AppError("OTP verification is only available for customer accounts", 403);
    }

    const body = zodParse(verifyOtpSchema, req.body);
    const result = await AuthService.verifyOtp(body, requestContext(req));

    setTokenCookies(res, role, result.accessToken, result.refreshToken);

    return res.status(200).json({
      success: true,
      message: "Email verified successfully. You are now signed in.",
      data: { user: result.user },
    });
  };

  const resendOtp = async (req: Request, res: Response): Promise<Response> => {
    if (role !== "customer") {
      throw new AppError("OTP resend is only available for customer accounts", 403);
    }

    const body = zodParse(resendOtpSchema, req.body);
    await AuthService.resendOtp(body, requestContext(req));

    return res.status(200).json({
      success: true,
      message: "If an unverified account with that email exists, a new verification code has been sent.",
    });
  };

  const resendVerification = async (req: Request, res: Response): Promise<Response> => {
    const email = (req.body as { email?: unknown }).email;

    if (typeof email !== "string" || !email.includes("@")) {
      throw new AppError("A valid email address is required", 400);
    }

    if (role === "customer") {
      await AuthService.resendVerificationEmail(email, requestContext(req));
    }

    return res.status(200).json({
      success: true,
      message: "If an unverified account with that email exists, a new verification code has been sent.",
    });
  };

  const refresh = async (req: Request, res: Response): Promise<Response> => {
    const refreshToken = readRefreshCookie(req, role);

    if (!refreshToken) {
      throw new AppError("No refresh token found - please sign in again", 401);
    }

    const result = await AuthService.refreshSession(refreshToken, requestContext(req));
    await AuthService.getAuthUser(result.accessToken, role);

    setTokenCookies(res, role, result.accessToken, result.refreshToken);

    return res.status(200).json({
      success: true,
      message: "Session refreshed successfully",
    });
  };

  const getMe = async (req: Request, res: Response): Promise<Response> => {
    const token = readAccessCookie(req, role);
    if (!token) throw new AppError("Unauthorized", 401);

    try {
      const user = role === "customer" && isGuestToken(token)
        ? await resolveGuestPrincipal(token)
        : await AuthService.getAuthUser(token, role);

      return res.status(200).json({
        success: true,
        data: { user },
      });
    } catch (err) {
      // A rejected session (deleted account, stale token, role/state mismatch)
      // will never recover, so drop the cookies instead of retrying forever.
      if (err instanceof AppError && (err.statusCode === 401 || err.statusCode === 403)) {
        clearTokenCookies(res, role);
      }
      throw err;
    }
  };

  const forgotPassword = async (req: Request, res: Response): Promise<Response> => {
    const body = zodParse(forgotPasswordSchema, req.body);

    await AuthService.forgotPassword(body, role, requestContext(req));

    return res.status(200).json({
      success: true,
      message: "If an account with that email address exists, a password reset link has been sent.",
    });
  };

  const changePassword = async (req: Request, res: Response): Promise<Response> => {
    const token = readAccessCookie(req, role);
    if (!token) throw new AppError("Unauthorized", 401);

    const body = zodParse(changePasswordSchema, req.body);
    const user = await AuthService.getAuthUser(token, role);

    await AuthService.changePassword(user.id, token, body, {
      ...requestContext(req),
      ...(user.shopId !== undefined ? { shopId: user.shopId } : {}),
    });

    // Sessions were revoked server-side; clear this device's cookies too.
    clearTokenCookies(res, role);

    return res.status(200).json({
      success: true,
      message: "Password updated successfully. Please sign in again.",
    });
  };

  const setPassword = async (req: Request, res: Response): Promise<Response> => {
    const token = readAccessCookie(req, role);
    if (!token) throw new AppError("Unauthorized", 401);

    if (role === "customer" && isGuestToken(token)) {
      throw new AppError("Guest accounts cannot set a password", 400);
    }

    const user = await AuthService.getAuthUser(token, role);

    await AuthService.setPassword(user.id, role, requestContext(req));

    return res.status(200).json({
      success: true,
      message: "We've emailed you a link to set your password.",
    });
  };

  const resetPassword = async (req: Request, res: Response): Promise<Response> => {
    const body = zodParse(resetPasswordSchema, req.body);

    await AuthService.resetPassword(body, requestContext(req));

    return res.status(200).json({
      success: true,
      message: "Password reset successfully. You may now sign in with your new password.",
    });
  };

  const logout = async (req: Request, res: Response): Promise<Response> => {
    const token = readAccessCookie(req, role);
    const scope = req.query["scope"] === "local" ? "local" : "global";

    if (token && role === "customer" && isGuestToken(token)) {
      await revokeGuestSession(token);
    } else if (token) {
      await AuthService.logout(token, scope, requestContext(req));
    }

    clearTokenCookies(res, role);

    return res.status(200).json({
      success: true,
      message: scope === "global"
        ? "Logged out from all devices successfully"
        : "Logged out successfully",
    });
  };

  return {
    guestCheckout,
    login,
    register,
    socialLogin,
    verifyOtp,
    resendOtp,
    resendVerification,
    refresh,
    getMe,
    forgotPassword,
    changePassword,
    setPassword,
    resetPassword,
    logout,
  };
}
