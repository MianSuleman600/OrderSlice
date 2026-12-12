// src/core/auth/auth.middleware.ts


import type { Request, Response, NextFunction } from "express";
import { prisma }           from "../../config/prisma.js";
import { AppError }         from "../../utils/AppError.js";
import { auditLog }         from "./auth.audit.js";
import { ACCESS_COOKIE_BY_ROLE, findCustomerAccess, resolveAccessPrincipal } from "./auth.principal.js";
import type { UserRole } from "./auth.types.js";

const authenticatedRequests = new WeakSet<Request>();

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
    if (authenticatedRequests.has(req) && req.user?.role === expectedRole) return next();

    // ── 1. Extract access token from cookie ───────────────────────────────────
    const token = resolveAccessToken(req, expectedRole);
    if (!token) {
      return next(new AppError("Unauthorized — please sign in to continue", 401));
    }

    const user = await resolveAccessPrincipal(token, expectedRole, {
      ipAddress: req.clientIp,
      userAgent: req.headers["user-agent"],
    });
    req.user = user;
    if (user.shopId) req.shopContext = user.shopId;
    authenticatedRequests.add(req);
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
// Confirms the principal resolved an active shop from the owner's database profile.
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
    if (req.user.isGuest && req.user.customerId) return next();

    if (!req.user.emailVerified) {
      return next(
        new AppError(
          "Your email address has not been verified. Please check your inbox.",
          403,
        ),
      );
    }

    const customer = await findCustomerAccess(req.user.id);
    if (!customer) {
      return next(new AppError("Customer record not found", 404));
    }

    if (customer.status === "pending_deletion" || customer.status === "deleted") {
      return next(new AppError("This account has been deleted", 401));
    }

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
