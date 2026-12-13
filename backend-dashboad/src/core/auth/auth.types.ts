// src/core/auth/auth.types.ts

import type { AdminAccess } from "../../../generated/prisma/enums.js";
import type { describeImage } from "../../features/Upload/media.view.js";

export type UserRole = "admin" | "owner" | "customer";

// ─────────────────────────────────────────────────────────────────────────────
// AuthUser — hydrated on every protected request via req.user
// ─────────────────────────────────────────────────────────────────────────────
export interface AuthUser {
  id:            string;
  email:         string | null;
  role:          UserRole;
  fullName:      string | null;
  emailVerified: boolean;

  adminAccess?: AdminAccess;

  // Owner-only
  shopId?:   string;
  shopName?: string;
  planFeatures?: {
    pushNotifications: boolean;
    onlinePayments:    boolean;
    advancedReports:   boolean;
    loyaltyProgram:    boolean;
  };

  // Customer-only
  customerId?: string;
  isGuest?: boolean;
  /** False for OAuth-only accounts (e.g. Google) with no password. */
  hasPassword?: boolean;
  avatarUrl?:  string | null;
  avatarAssetId?: string | null;
  avatar?: ReturnType<typeof describeImage>;
  phone?:      string | null;
}

// ─────────────────────────────────────────────────────────────────────────────
// Express type augmentation — single source of truth
// Fixes all "Property 'user' does not exist on type 'Request'" errors
// ─────────────────────────────────────────────────────────────────────────────
declare global {
  namespace Express {
    interface User extends AuthUser {}

    interface Request {
      /** Populated by authenticate() middleware */
      user?: User;

      /**
       * Resolved shop ID for the current request.
       * Set by requireShop() middleware. Used by downstream handlers
       * to scope all DB queries to the correct tenant.
       */
      shopId?: string;

      /**
       * Resolved shop context (alias for shopId).
       * Set by authenticate() when role === "owner", or from :shopId param for admin.
       */
      shopContext?: string;

      /** Raw IP from X-Forwarded-For (set by trustProxy config) */
      clientIp?: string;
    }
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Service return shapes
// ─────────────────────────────────────────────────────────────────────────────
export interface LoginResponse {
  accessToken:  string;
  refreshToken: string;
  user:         AuthUser;
}

export interface RefreshResponse {
  accessToken:  string;
  refreshToken: string;
}
