import type { RequestHandler } from "express";
import type { AdminAccess } from "../../../generated/prisma/enums.js";
import { auditLog, requestContext } from "../../core/auth/auth.audit.js";
import { AppError } from "../../utils/AppError.js";
import { requireRecentAdminMfa, verifiedAdminSessionId } from "../../core/auth/admin.session.js";
import { ACCESS_COOKIE_BY_ROLE } from "../../core/auth/auth.principal.js";

const shared = new Set(["profile"]);
const accessBySection: Record<Exclude<AdminAccess, "platform">, ReadonlySet<string>> = {
  operations: new Set(["alerts", "invites", "leads", "media-reports", "orders", "shops"]),
  finance: new Set(["finance", "payments", "plans", "reports", "subscriptions"]),
  support: new Set(["orders", "support"]),
};

export function canAccessAdminRoute(access: AdminAccess | undefined, method: string, path: string): boolean {
  if (access === "platform") return true;
  if (!access) return false;

  const [, section = "", resource, action, extra] = path.toLowerCase().replace(/\/$/, "").split("/");
  const read = method === "GET" || method === "HEAD";
  if (section === "hybrid-billing") {
    if (action === "payment-corrections") return access === "finance" && (read || method === "POST");
    return access === "finance" || (access === "operations" && read);
  }
  if (section === "hybrid-pricing") return access === "finance" && read;
  if (section === "payments" && resource === "platform-settings") return false;
  if (section === "plans" && resource === "definitions") return read && access === "finance";
  if (section === "orders") return accessBySection[access].has(section)
    && (read || (method === "PATCH" && Boolean(resource) && action === "case" && extra === undefined));
  return shared.has(section) || accessBySection[access].has(section);
}

export const requireAdminAccess: RequestHandler = (req, _res, next) => {
  if (req.user?.role === "admin" && canAccessAdminRoute(req.user.adminAccess, req.method, req.path)) {
    if (!needsRecentMfa(req.method, req.path)) return next();
    const token = req.cookies?.[ACCESS_COOKIE_BY_ROLE.admin] as string | undefined;
    if (!token) return next(new AppError("Sign in to continue", 401));
    return requireRecentAdminMfa(verifiedAdminSessionId(token), req.user.id).then(() => next(), next);
  }
  auditLog("auth.access.denied", {
    userId: req.user?.id,
    ...requestContext(req),
    metadata: { area: "platform_admin", method: req.method, section: req.path.split("/")[1] },
  });
  next(new AppError("Your admin role does not have access to this action", 403, "ADMIN_ACCESS_DENIED"));
};

function needsRecentMfa(method: string, path: string) {
  const normalized = path.toLowerCase().replace(/\/$/, "");
  return (method === "PATCH" && /^\/(team\/[^/]+|payments\/refunds\/[^/]+\/status)$/.test(normalized))
    || (method === "POST" && /^\/(hybrid-pricing|payments\/payouts\/(batch-approve|[^/]+\/(approve|reject|process)))$/.test(normalized))
    || (method === "POST" && /^\/hybrid-billing\/[^/]+\/payment-corrections$/.test(normalized))
    || (method === "PUT" && normalized === "/settings")
    || (method === "DELETE" && normalized === "/hybrid-pricing/scheduled");
}
