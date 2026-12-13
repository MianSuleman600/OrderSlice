// src/core/auth/auth.controller.ts

import type { Request, Response } from "express";
import * as AuthService from "./auth.service.js";
import { AppError } from "../../utils/AppError.js";
import { zodParse } from "../../utils/zodParse.js";
import { requestContext } from "./auth.audit.js";
import { env } from "../../config/env.js";
import type { UserRole } from "./auth.types.js";
import { z } from "zod";
import { prepareAdminMfa, verifyAdminMfa, verifyRecentAdminMfa } from "./admin.mfa.js";
import { ADMIN_MFA_PENDING_MS, ADMIN_SESSION_MAX_MS, checkAdminSession, removeAdminSession, verifiedAdminSessionId } from "./admin.session.js";
import { decodeJwtPayload } from "./auth.session.js";
import { disconnectAdminSockets } from "../realtime/socketServer.js";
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
const ADMIN_COOKIE = { ...COOKIE_BASE, sameSite: "lax" as const };
const PENDING_ADMIN_COOKIE = "admin_mfa_pending";
const mfaSchema = z.object({ code: z.string().regex(/^\d{6}$/), factorId: z.uuid().optional() });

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
  if (role === "admin") {
    const exp = decodeJwtPayload(access)?.exp;
    const ttl = typeof exp === "number" ? Math.max(0, Math.min(exp * 1000 - Date.now(), ADMIN_SESSION_MAX_MS)) : 0;
    res.cookie(ACCESS_COOKIE_BY_ROLE.admin, access, { ...ADMIN_COOKIE, maxAge: ttl });
    res.cookie(REFRESH_COOKIE_BY_ROLE.admin, refresh, { ...ADMIN_COOKIE, maxAge: ADMIN_SESSION_MAX_MS });
    return;
  }
  // Clear legacy/shared cookies to avoid cross-app role collisions on localhost.
  res.clearCookie("access_token", { ...COOKIE_BASE });
  res.clearCookie("refresh_token", { ...COOKIE_BASE });

  res.cookie(ACCESS_COOKIE_BY_ROLE[role], access, { ...COOKIE_BASE, maxAge: TTL_ACCESS_MS });
  res.cookie(REFRESH_COOKIE_BY_ROLE[role], refresh, { ...COOKIE_BASE, maxAge: TTL_REFRESH_MS });
}

export function clearTokenCookies(res: Response, role: UserRole): void {
  if (role === "admin") {
    res.clearCookie(ACCESS_COOKIE_BY_ROLE.admin, ADMIN_COOKIE);
    res.clearCookie(REFRESH_COOKIE_BY_ROLE.admin, ADMIN_COOKIE);
    res.clearCookie(PENDING_ADMIN_COOKIE, ADMIN_COOKIE);
    return;
  }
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
    if (role === "admin") {
      const mfa = await prepareAdminMfa(result.accessToken);
      clearTokenCookies(res, role);
      res.cookie(PENDING_ADMIN_COOKIE, result.accessToken, { ...ADMIN_COOKIE, maxAge: ADMIN_MFA_PENDING_MS });
      return res.set("Cache-Control", "no-store").json({ success: true, data: { mfa } });
    }

    setTokenCookies(res, role, result.accessToken, result.refreshToken);

    return res.status(200).json({
      success: true,
      message: "Logged in successfully",
      data: { user: result.user },
    });
  };

  const verifyMfa = async (req: Request, res: Response): Promise<Response> => {
    const { code, factorId } = zodParse(mfaSchema, req.body);
    const pending = req.cookies?.[PENDING_ADMIN_COOKIE] as string | undefined;
    const result = await verifyAdminMfa(pending, code, factorId, requestContext(req));
    res.clearCookie(PENDING_ADMIN_COOKIE, ADMIN_COOKIE);
    setTokenCookies(res, "admin", result.accessToken, result.refreshToken);
    return res.set("Cache-Control", "no-store").json({ success: true, data: { user: result.user } });
  };

  const recordActivity = async (req: Request, res: Response): Promise<Response> => {
    const token = readAccessCookie(req, "admin");
    if (!token) throw new AppError("Sign in to continue", 401);
    const user = await AuthService.getAuthUser(token, "admin");
    await checkAdminSession(verifiedAdminSessionId(token), user.id, true);
    return res.status(204).end();
  };

  const reauthenticate = async (req: Request, res: Response): Promise<Response> => {
    const token = readAccessCookie(req, "admin");
    if (!token) throw new AppError("Sign in to continue", 401);
    const { code } = zodParse(mfaSchema, req.body);
    const result = await verifyRecentAdminMfa(token, code, requestContext(req));
    setTokenCookies(res, "admin", result.accessToken, result.refreshToken);
    return res.status(204).end();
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
    if (role === "admin") throw new AppError("Use your admin password and authenticator to sign in", 403);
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

    let result: Awaited<ReturnType<typeof AuthService.refreshSession>>;
    try {
      result = await AuthService.refreshSession(refreshToken, requestContext(req), role);
      await AuthService.getAuthUser(result.accessToken, role);
    } catch (error) {
      if (role === "admin" && error instanceof AppError && [401, 403].includes(error.statusCode)) {
        clearTokenCookies(res, role);
      }
      throw error;
    }

    setTokenCookies(res, role, result.accessToken, result.refreshToken);

    return res.status(200).json({
      success: true,
      message: "Session refreshed successfully",
    });
  };

  const getMe = async (req: Request, res: Response): Promise<Response> => {
    const token = readAccessCookie(req, role);
    if (!token) {
      if (role === "admin" && !readRefreshCookie(req, role)) {
        throw new AppError("Sign in to continue", 401, "ADMIN_SIGN_IN_REQUIRED");
      }
      throw new AppError("Unauthorized", 401);
    }

    try {
      const user = role === "customer" && isGuestToken(token)
        ? await resolveGuestPrincipal(token)
        : await AuthService.getAuthUser(token, role);

      return res.status(200).json({
        success: true,
        data: { user },
      });
    } catch (err) {
      // An expired admin access JWT can still be refreshed while the app session is valid.
      const terminalAdmin = err instanceof AppError && (
        err.statusCode === 403 || ["ADMIN_MFA_REQUIRED", "ADMIN_SESSION_EXPIRED", "ADMIN_SIGN_IN_REQUIRED"].includes(err.code)
      );
      if ((role === "admin" && terminalAdmin)
        || (role !== "admin" && err instanceof AppError && [401, 403].includes(err.statusCode))) {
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
    }, role === "admin");
    if (role === "admin") disconnectAdminSockets(user.id);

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
    let token = readAccessCookie(req, role);
    const scope = req.query["scope"] === "local" ? "local" : "global";

    if (role === "admin") {
      clearTokenCookies(res, role);
      let user = token ? await AuthService.getAuthUser(token, role).catch(() => null) : null;
      const refreshToken = readRefreshCookie(req, role);
      if (!user && refreshToken) {
        const session = await AuthService.refreshSession(refreshToken, requestContext(req), role).catch(() => null);
        if (session) {
          token = session.accessToken;
          user = await AuthService.getAuthUser(token, role).catch(() => null);
        }
      }
      if (user && token) {
        await removeAdminSession(verifiedAdminSessionId(token), user.id, scope);
        disconnectAdminSockets(user.id);
        await AuthService.logout(token, scope, requestContext(req));
      }
    } else if (token && isGuestToken(token) && role === "customer") {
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
    verifyMfa,
    recordActivity,
    reauthenticate,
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
