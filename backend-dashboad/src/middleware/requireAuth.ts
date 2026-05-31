// src/middleware/requireAuth.ts
import type { Request, Response, NextFunction } from "express";
import { prisma }   from "../config/prisma.js";
import { AppError } from "../utils/AppError.js";

// â”€â”€â”€ Module augmentation â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
//
// Extend Express's Request so every downstream handler has a typed, non-optional
// `shopId` after this middleware runs â€” no casting required in controllers.
//
declare global {
  namespace Express {
    interface Request {
      /** Verified shop id, injected by requireShop. Never trust req.body.shopId. */
      shopId?: string;
    }
  }
}

// â”€â”€â”€ requireShop â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
//
// Resolves the shop that is owned by (or scoped to) the authenticated user and
// attaches its id to `req.shopId`.
//
// MUST run AFTER `authenticate` (which populates `req.user`).
//
// Multi-tenant guarantee
// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
// The shopId is resolved exclusively from the verified JWT owner (`req.user.id`),
// never from anything the caller sends.  Even if a malicious client injects
// `shopId` into the request body, the controller overwrites it:
//
//   createOrderSchema.parse({ ...req.body, shopId: req.shopId })  â† wins
//
// Liveness checks
// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
// We reject requests for suspended/inactive shops early here so that no
// business logic ever runs against a shop in a bad state.
//
export const requireShop = async (
  req:  Request,
  _res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    if (!req.user?.id) {
      return next(new AppError("Authentication required", 401));
    }

    const shop = await prisma.shop.findFirst({
      where:  { ownerId: req.user.id },
      select: {
        id:     true,
        status: true,
      },
    });

    if (!shop) {
      return next(new AppError("No shop found for this account", 404));
    }

    if (shop.status === "suspended") {
      // Operator accounts can be suspended for billing, policy violations, etc.
      return next(
        new AppError(
          "Your shop has been suspended. Please contact support.",
          403,
        ),
      );
    }

    if (shop.status !== "active") {
      // Soft-disabled by the owner themselves (e.g. "temporarily closed")
      return next(
        new AppError(
          "Shop is currently inactive. Re-activate it from your dashboard.",
          403,
        ),
      );
    }

    req.shopId = shop.id;
    next();
  } catch (err) {
    next(err);
  }
};

// â”€â”€â”€ requireRole â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
//
// Optional guard that enforces a minimum role on the authenticated user.
// Use after `authenticate` for admin-only or manager-only routes.
//
// Example usage in a router:
//
//   router.delete(
//     "/:orderId",
//     requireRole(["admin", "manager"]),
//     asyncHandler(deleteOrder),
//   );
//
export type AppRole = "owner" | "manager" | "staff" | "admin";

export const requireRole = (...allowed: AppRole[]) => {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      return next(new AppError("Authentication required", 401));
    }

    const userRole = req.user.role as AppRole | undefined;

    if (!userRole || !allowed.includes(userRole)) {
      return next(
        new AppError(
          `Access denied. Required role: [${allowed.join(", ")}]`,
          403,
        ),
      );
    }

    next();
  };
};

// â”€â”€â”€ requireVerifiedShopOwner â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
//
// Convenience composition: authenticate + requireShop + requireRole("owner").
// Import and spread into a router.use() call for owner-only route groups.
//
// Usage:
//   router.use(...requireVerifiedShopOwner);
//
export const requireVerifiedShopOwner = [
  // authenticate is intentionally NOT included here â€” it should be applied
  // globally at the app level or explicitly in each router so the order is clear.
  requireShop,
  requireRole("owner"),
];

