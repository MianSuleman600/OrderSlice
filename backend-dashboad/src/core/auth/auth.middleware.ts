// src/core/auth/auth.middleware.ts


import type { Request, Response, NextFunction } from "express";
import { supabaseAdmin }    from "../../config/supabaseClient.js";
import { prisma }           from "../../config/prisma.js";
import { AppError }         from "../../utils/AppError.js";
import { auditLog }         from "./auth.audit.js";
import { findUserByIdentity } from "./auth.identity.js";
import type { AuthUser, UserRole } from "./auth.types.js";

// =============================================================================
// CONSTANTS & TYPE GUARDS
// =============================================================================

const VALID_ROLES = new Set<string>(["admin", "owner", "customer"]);
const ACCESS_COOKIE_BY_ROLE: Record<UserRole, string> = {
  admin: "admin_access_token",
  owner: "owner_access_token",
  customer: "customer_access_token",
};

function isUserRole(value: unknown): value is UserRole {
  return typeof value === "string" && VALID_ROLES.has(value);
}

function inferExpectedRoleFromRequest(req: Request): UserRole {
  const url = (req.originalUrl ?? req.url ?? "").toLowerCase();

  if (url.startsWith("/api/v1/customer/") || url.startsWith("/customer/")) {
    return "customer";
  }

  if (url.startsWith("/api/v1/admin/") || url.startsWith("/admin/")) {
    return "admin";
  }

  return "owner";
}

function resolveAccessToken(req: Request, expectedRole: UserRole): string | undefined {
  const roleCookie = ACCESS_COOKIE_BY_ROLE[expectedRole];

  return req.cookies?.[roleCookie] as string | undefined;
}

// =============================================================================
// injectClientIp
//
// Normalises the client IP from X-Forwarded-For into req.clientIp.
// Must be applied before any rate limiter or audit logger that needs the IP.
//
// Requires app.set("trust proxy", 1) in your Express app setup if you're
// behind a single reverse proxy (e.g. nginx, Heroku, Railway, Fly.io).
// =============================================================================

export function injectClientIp(
  req:  Request,
  _res: Response,
  next: NextFunction,
): void {
  const forwarded = req.headers["x-forwarded-for"];
  const resolved =
    typeof forwarded === "string"
      ? (forwarded.split(",")[0]?.trim() ?? req.ip)
      : req.ip;
  // Only assign when truthy — satisfies exactOptionalPropertyTypes
  // (req.clientIp is declared as `string | undefined`, not just `string`)
  if (resolved !== undefined) req.clientIp = resolved;
  next();
}

export async function authenticate(
  req:  Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const expectedRole = inferExpectedRoleFromRequest(req);

    // ── 1. Extract access token from cookie ───────────────────────────────────
    const token = resolveAccessToken(req, expectedRole);
    if (!token) {
      return next(new AppError("Unauthorized — please sign in to continue", 401));
    }

    // ── 2. Validate token with Supabase ───────────────────────────────────────
    const { data, error } = await supabaseAdmin.auth.getUser(token);
    if (error || !data.user) {
      return next(new AppError("Session expired — please sign in again", 401));
    }

    const { user } = data;

    // ── 3. Validate role from JWT metadata ────────────────────────────────────
    const metaRole: unknown = user.user_metadata?.role;
    if (!isUserRole(metaRole)) {
      console.error(
        `[AUTH] Invalid role in JWT uid=${user.id} metaRole=${String(metaRole)}`,
      );
      return next(new AppError("Account has no valid role assigned — contact support", 401));
    }

    const userRole: UserRole = metaRole;

    if (userRole !== expectedRole) {
      return next(new AppError("Session role mismatch â€” please sign in again", 401));
    }

    // ── 4. Resolve internal User via Identity ─────────────────────────────────
    // After Identity refactoring, User.id !== supabaseUid. Lookup by identity
    // first, then fall back to backward-compatible direct find.
    const supabaseId = user.id;
    let internalUser = await findUserByIdentity("supabase", supabaseId);

    if (!internalUser) {
      // Backward compat: old records where User.id === supabaseUid
      const oldUser = await prisma.user.findUnique({
        where: { id: supabaseId },
        select: { id: true, email: true, role: true },
      });
      if (oldUser) {
        internalUser = oldUser;
        try {
          await prisma.userIdentity.create({
            data: {
              provider: "supabase",
              providerUserId: supabaseId,
              userId: oldUser.id,
              email: oldUser.email,
            },
          });
        } catch {
          // ignore duplicate key race
        }
      }
    }

    if (!internalUser) {
      return next(new AppError("User record not found", 401));
    }

    if (String(internalUser.role) !== userRole) {
      console.error(
        `[AUTH] Role mismatch uid=${supabaseId} jwt=${userRole} db=${internalUser.role}`,
      );
      auditLog("auth.role.mismatch", {
        userId:    internalUser.id,
        ipAddress: req.clientIp,
        userAgent: req.headers["user-agent"] as string | undefined,
        metadata:  { jwtRole: userRole, dbRole: String(internalUser.role) },
      });
      return next(new AppError("Account integrity error — please contact support", 403));
    }

    // ── 5. Build AuthUser from internal User + JWT metadata ─────────────────
    const authUser: AuthUser = {
      id:            internalUser.id,
      email:         internalUser.email,
      role:          internalUser.role as UserRole,
      fullName:      (user.user_metadata?.fullName as string | undefined) ?? null,
      emailVerified: !!user.email_confirmed_at,
    };

    if (userRole === "owner") {
      let shopId = user.user_metadata?.shopId as string | undefined;
      let shopName = user.user_metadata?.shopName as string | undefined;

      if (!shopId) {
        const ownerProfile = await prisma.profile.findUnique({
          where: { userId: internalUser.id },
          include: {
            shops: {
              where: { status: "active" },
              select: { id: true, profile: { select: { shopName: true } } },
              take: 1,
            },
          },
        });

        if (ownerProfile?.shops.length) {
          shopId = ownerProfile.shops[0]?.id;
          shopName = ownerProfile.shops[0]?.profile?.shopName ?? shopName;
        }
      }

      if (shopId) {
        authUser.shopId = shopId;
        req.shopContext = shopId;
      }
      if (shopName) authUser.shopName = shopName;
    }

    if (userRole === "customer") {
      const customerId = user.user_metadata?.customerId as string | undefined;
      if (customerId) authUser.customerId = customerId;
    }

    req.user = authUser;
    next();
  } catch (err) {
    next(err);
  }
}

// =============================================================================
// requireRole
//
// Sync — zero DB calls.
// Must be placed AFTER authenticate in the middleware chain.
//
// Usage: requireRole("admin", "owner")
// =============================================================================

export function requireRole(...roles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      return next(new AppError("Unauthorized", 401));
    }

    if (!roles.includes(req.user.role)) {
      auditLog("auth.access.denied", {
        userId:    req.user.id,
        shopId:    req.user.shopId ?? req.shopContext,   // both string | undefined — OK
        ipAddress: req.clientIp,
        userAgent: req.headers["user-agent"] as string | undefined,
        metadata:  { requiredRoles: roles, actualRole: req.user.role },
      });
      return next(
        new AppError(
          `Forbidden — this resource requires one of the following roles: ${roles.join(", ")}`,
          403,
        ),
      );
    }

    next();
  };
}

// =============================================================================
// requireShop
//
// Sync — zero DB calls.
// Confirms req.user.shopId is present (set from JWT metadata by authenticate).
// Admins bypass — they operate via explicit :shopId route params.
//
// Usage: any owner-scoped route that does NOT need to verify active status.
// =============================================================================

export function requireShop(
  req:  Request,
  _res: Response,
  next: NextFunction,
): void {
  if (!req.user) {
    return next(new AppError("Unauthorized", 401));
  }

  if (req.user.role === "admin") {
    const adminShopId = req.params["shopId"] as string | undefined;
    if (adminShopId) {
      req.shopId = adminShopId;
      req.shopContext = adminShopId;
    }
    return next();
  }

  if (!req.user.shopId) {
    return next(
      new AppError("No shop is linked to your account — please contact support", 403),
    );
  }

  req.shopId = req.user.shopId;
  req.shopContext = req.user.shopId;
  next();
}

// =============================================================================
// requireActiveShop
//
// Async — 1 DB call.
// Resolves shopId from :shopId param (admin) or req.user.shopId (owner).
// Confirms shop.status === "active" before allowing the request through.
//
// Also writes req.shopContext so downstream handlers never re-query the shopId.
//
// Usage: any route that must guarantee the shop is currently operational.
// =============================================================================

export async function requireActiveShop(
  req:  Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) return next(new AppError("Unauthorized", 401));

    const rawShopId: string | undefined =
      (req.params["shopId"] as string | undefined) ?? req.user.shopId;

    if (!rawShopId) {
      return next(new AppError("Shop ID is required", 400));
    }

    const shopId: string = rawShopId;

    const shop = await prisma.shop.findUnique({
      where:  { id: shopId },
      select: { status: true },
    });

    if (!shop) {
      return next(new AppError("Shop not found", 404));
    }

    if (shop.status !== "active") {
      return next(
        new AppError(
          `This shop is currently ${shop.status} and cannot process requests`,
          403,
        ),
      );
    }

    req.shopId = shopId;
    req.shopContext = shopId;
    next();
  } catch (err) {
    next(err);
  }
}

export function requireShopOwnership(
  req:  Request,
  _res: Response,
  next: NextFunction,
): void {
  if (!req.user) {
    return next(new AppError("Unauthorized", 401));
  }

  // Admins bypass ownership — they own all shops implicitly
  if (req.user.role === "admin") {
    return next();
  }

  const targetShopId = req.params["shopId"] as string | undefined;
  if (!targetShopId) {
    return next(new AppError(":shopId route parameter is required", 400));
  }

  if (!req.user.shopId) {
    return next(new AppError("No active shop is linked to your account", 403));
  }

  if (req.user.shopId !== targetShopId) {
    auditLog("auth.access.denied", {
      userId:    req.user.id,
      shopId:    req.user.shopId,
      ipAddress: req.clientIp,                               // string | undefined — OK
      userAgent: req.headers["user-agent"] as string | undefined,
      metadata:  { targetShopId, reason: "cross-shop access" },
    });
    return next(new AppError("Forbidden — you do not own this shop", 403));
  }

  next();
}

// =============================================================================
// requireVerifiedCustomer
//
// Async — 1 DB call.
// Confirms:
//   • emailVerified flag from JWT is true
//   • Customer record exists in DB
//   • Customer.status === "active" (not banned / still unverified)
//
// Also writes customerId onto req.user so downstream handlers skip re-querying.
// =============================================================================

export async function requireVerifiedCustomer(
  req:  Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) {
      return next(new AppError("Unauthorized", 401));
    }

    // Fast fail: check JWT flag before hitting DB
    if (!req.user.emailVerified) {
      return next(
        new AppError(
          "Your email address has not been verified. Please check your inbox.",
          403,
        ),
      );
    }

    const userId: string = req.user.id;

    const profile = await prisma.profile.findUnique({
      where:   { userId },
      include: { customer: { select: { id: true, status: true } } },
    });

    if (!profile?.customer) {
      return next(new AppError("Customer record not found", 404));
    }

    const { customer } = profile;

    if (customer.status === "banned") {
      return next(
        new AppError("Your account has been suspended — please contact support", 403),
      );
    }

    if (customer.status === "unverified") {
      return next(
        new AppError(
          "Your email address has not been verified. Please check your inbox.",
          403,
        ),
      );
    }

    // Hydrate customerId for downstream handlers — no re-query needed
    req.user.customerId = customer.id;
    next();
  } catch (err) {
    next(err);
  }
}

// =============================================================================
// requireSelfOrAdmin
//
// Sync — zero DB calls.
// Confirms the authenticated user is either the target user or an admin.
//
// Usage: GET /users/:userId/profile
// =============================================================================

export function requireSelfOrAdmin(
  req:  Request,
  _res: Response,
  next: NextFunction,
): void {
  if (!req.user) {
    return next(new AppError("Unauthorized", 401));
  }

  const targetUserId = req.params["userId"] as string | undefined;
  if (!targetUserId) {
    return next(new AppError(":userId route parameter is required", 400));
  }

  const isSelf  = req.user.id === targetUserId;
  const isAdmin = req.user.role === "admin";

  if (!isSelf && !isAdmin) {
    return next(
      new AppError("Forbidden — you can only access your own resources", 403),
    );
  }

  next();
}
