import { prisma } from "../../config/prisma.js";
import { supabaseAdmin } from "../../config/supabaseClient.js";
import { AppError } from "../../utils/AppError.js";
import { auditLog } from "./auth.audit.js";
import { findUserByIdentity } from "./auth.identity.js";
import { assertSessionUsable, tokenIssuedAt } from "./auth.session.js";
import { checkAdminSession, verifiedAdminSessionId } from "./admin.session.js";
import type { AuthUser, UserRole } from "./auth.types.js";
import { isGuestToken, resolveGuestPrincipal } from "./guestCustomer.js";

export const ACCESS_COOKIE_BY_ROLE: Record<UserRole, string> = {
  admin: "admin_access_token",
  owner: "owner_access_token",
  customer: "customer_access_token",
};

export function isUserRole(value: unknown): value is UserRole {
  return value === "admin" || value === "owner" || value === "customer";
}

export async function findCustomerAccess(userId: string) {
  const profile = await prisma.profile.findUnique({
    where: { userId },
    select: { customer: { select: { id: true, status: true } } },
  });
  return profile?.customer ?? null;
}

export async function findSupabaseAccount(supabaseId: string, expectedRole: UserRole) {
  // Older accounts used the Supabase subject as the internal user ID.
  const account = await findUserByIdentity("supabase", supabaseId)
    ?? await prisma.user.findUnique({
      where: { id: supabaseId },
      select: {
        id: true,
        email: true,
        role: true,
        passwordUpdatedAt: true,
        profile: { select: { customer: { select: { status: true } } } },
      },
    });
  if (expectedRole === "admin" && account?.role === "admin") {
    // Older sign-in recovery could leave a role row before provisioning a profile.
    const admin = await prisma.user.findUnique({
      where: { id: account.id, role: "admin" },
      select: { adminAccess: true, profile: { select: { id: true } } },
    });
    if (!admin?.profile || !admin.adminAccess) return null;
    return { ...account, adminAccess: admin.adminAccess };
  }
  return account;
}

export async function resolveAccessPrincipal(
  token: string,
  expectedRole: UserRole,
  context?: { ipAddress?: string | undefined; userAgent?: string | undefined },
): Promise<AuthUser> {
  if (isGuestToken(token)) {
    if (expectedRole !== "customer") throw new AppError("Unauthorized", 401);
    return resolveGuestPrincipal(token);
  }
  const { data, error } = await supabaseAdmin.auth.getUser(token);
  if (error || !data.user) {
    throw new AppError("Session expired — please sign in again", 401);
  }

  const { user } = data;
  const internalUser = await findSupabaseAccount(user.id, expectedRole);
  if (!internalUser) {
    if (expectedRole === "admin") throw new AppError("Sign in to continue", 401, "ADMIN_SIGN_IN_REQUIRED");
    throw new AppError("User record not found", 401);
  }
  if (internalUser.role !== expectedRole) {
    auditLog("auth.role.mismatch", {
      userId: internalUser.id,
      ...context,
      metadata: { expectedRole, dbRole: internalUser.role },
    });
    throw new AppError("Account integrity error — please contact support", 403);
  }

  // Reject stale tokens (issued before the last password change) and accounts
  // that are deleted or mid-deletion. Supabase keeps old access tokens valid
  // until expiry, so this is the only server-side revocation point.
  assertSessionUsable({
    email:             internalUser.email,
    passwordUpdatedAt: internalUser.passwordUpdatedAt,
    customerStatus:    internalUser.profile?.customer?.status,
    tokenIssuedAt:     tokenIssuedAt(token),
  });
  if (expectedRole === "admin") {
    await checkAdminSession(verifiedAdminSessionId(token), internalUser.id);
  }

  const fullName: unknown = user.user_metadata?.fullName;
  const principal: AuthUser = {
    id: internalUser.id,
    email: internalUser.email,
    role: expectedRole,
    ...("adminAccess" in internalUser && { adminAccess: internalUser.adminAccess }),
    fullName: typeof fullName === "string" ? fullName : null,
    emailVerified: Boolean(user.email_confirmed_at),
    hasPassword:
      (user.identities ?? []).some((identity) => identity.provider === "email") ||
      user.app_metadata?.["provider"] === "email",
  };

  if (expectedRole === "owner") {
    const profile = await prisma.profile.findUnique({
      where: { userId: internalUser.id },
      select: {
        shops: {
          where: { status: "active" },
          select: { id: true, profile: { select: { shopName: true } } },
        },
      },
    });
    if (profile?.shops) {
      principal.shopId = profile.shops.id;
      const shopName = profile.shops.profile?.shopName;
      if (shopName) principal.shopName = shopName;
    }
  }

  return principal;
}
