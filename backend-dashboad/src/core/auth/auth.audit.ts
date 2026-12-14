// src/core/auth/auth.audit.ts
import { prisma } from "../../config/prisma.js";
import type { Request } from "express";

export type AuditAction =
  // ── Session ──────────────────────────────────────────────────────────────
  | "auth.login.success"
  | "auth.login.failure"
  | "auth.logout.local"
  | "auth.logout.global"
  | "auth.token.refresh"
  | "auth.session.expired"
  | "admin.mfa.success"
  | "admin.mfa.failure"

  // ── Registration / verification ──────────────────────────────────────────
  | "auth.register.owner"
  | "auth.register.customer"
  | "auth.otp.verify.success"
  | "auth.otp.verify.failure"
  | "auth.otp.resend"
  | "auth.email.resend_verification"
  | "auth.social_login.success"
  | "auth.social_login.failure"

  // ── Password ─────────────────────────────────────────────────────────────
  | "auth.password.change"
  | "auth.password.reset_request"
  | "auth.password.reset_complete"
  | "auth.password.change_failure"
  | "auth.password.setup_request"
  | "auth.password.setup_failure"

  // ── Account lifecycle ────────────────────────────────────────────────────
  | "auth.account.delete"

  // ── Loyalty ───────────────────────────────────────────────────────────────
  | "loyalty.redeem"

  // ── Access control ───────────────────────────────────────────────────────
  | "auth.access.denied"
  | "auth.role.mismatch"
  | "shop.order_intake.updated"
  | "admin.shop.order_intake.override"
  | "admin.shop.bulk_action"
  | "admin.team.access_changed"
  | "admin.billing.enabled"
  | "admin.billing.trial_started"
  | "admin.billing.payment_recorded"
  | "admin.billing.payment_corrected"
  | "admin.billing.cash_refund_recorded"
  | "admin.billing.resumed"
  | "admin.billing.pricing_published"
  | "admin.billing.pricing_cancelled"
  | "admin.settings.updated"
  | "admin.billing.stopped"
  | "admin.invitation.created"
  | "admin.invitation.resent"
  | "admin.invitation.revoked"

  // ── Admin money / plan actions (compliance-sensitive) ──────────────────────
  | "admin.refund.status_changed"
  | "admin.payout.processed"
  | "admin.payout.approved"
  | "admin.payout.rejected"
  | "admin.payout.batch_approved"
  | "admin.platform_settings.updated"
  | "admin.shop.status_changed"
  | "admin.shop.test_order_verified"
  | "admin.shop.loyalty_config.updated"
  | "admin.plan.assigned"
  | "admin.plan.limits_updated"
  | "admin.plan.grace_granted"
  | "admin.subscription.created"
  | "admin.subscription.cancelled"
  | "admin.plan.definition.created"
  | "admin.plan.definition.updated"
  | "admin.plan.definition.deleted"
  | "admin.phone.blocked"
  | "admin.phone.unblocked";

// =============================================================================
// CONTEXT
//
// Every optional field explicitly declares `| undefined` so callers that
// pass `string | undefined` values satisfy `exactOptionalPropertyTypes: true`.
// Without `| undefined`, TS requires the key to be absent — not set to undefined.
// =============================================================================

export interface AuditContext {
  userId?:    string | undefined;
  shopId?:    string | undefined;   
  email?:     string | undefined;
  ipAddress?: string | undefined;
  userAgent?: string | undefined;
  metadata?:  Record<string, unknown> | undefined;
}

// =============================================================================
// HELPERS — extract request context
// =============================================================================

/**
 * Extracts IP and User-Agent from an Express request.
 * Respects X-Forwarded-For when behind a reverse proxy.
 *
 * Returns `string | undefined` for each field — compatible with AuditContext
 * under exactOptionalPropertyTypes because the interface now declares `| undefined`.
 */
export function requestContext(req: Request): {
  ipAddress: string | undefined;
  userAgent: string | undefined;
} {
  const forwarded = req.headers["x-forwarded-for"];
  const ip =
    typeof forwarded === "string"
      ? (forwarded.split(",")[0]?.trim() ?? undefined)
      : (req.socket?.remoteAddress ?? undefined);

  return {
    ipAddress: ip,
    userAgent: req.headers["user-agent"] ?? undefined,
  };
}

// =============================================================================
// PRISMA AUDIT LOG TYPE
//
// The `authAuditLog` table is not in the Prisma schema yet.
// Add the model from `prisma-auth-audit-log.prisma` and run:
//   npx prisma migrate dev --name add_auth_audit_log
//
// Until then the cast below keeps TypeScript happy and the runtime
// .catch() silently swallows the "unknown table" DB error — no request is blocked.
// =============================================================================

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const auditTable = (prisma as any).authAuditLog as {
  create: (args: {
    data: {
      action:    string;
      userId:    string | null;
      shopId:    string | null;
      email:     string | null;
      ipAddress: string | null;
      userAgent: string | null;
      metadata:  Record<string, unknown>;
    };
  }) => Promise<unknown>;
} | undefined;

// =============================================================================
// MAIN EXPORT
// =============================================================================

/**
 * Write an audit event.
 * Always fire-and-forget — never awaited, never throws.
 */
export function auditLog(action: AuditAction, context: AuditContext): void {
  setImmediate(() => {
    if (!auditTable) {
      // Table not migrated yet — log to console so events aren't lost in dev
      console.info("[AUDIT]", action, {
        userId:    context.userId,
        shopId:    context.shopId,
        email:     context.email,
        ipAddress: context.ipAddress,
      });
      return;
    }

    auditTable
      .create({
        data: {
          action,
          userId:    context.userId    ?? null,
          shopId:    context.shopId    ?? null,
          email:     context.email     ?? null,
          ipAddress: context.ipAddress ?? null,
          userAgent: context.userAgent ?? null,
          metadata:  context.metadata  ?? {},
        },
      })
      .catch((err: unknown) => {
        // Log to stderr so it surfaces in monitoring — never throw
        console.error("[AUDIT] Write failed", {
          action,
          userId: context.userId,
          shopId: context.shopId,
          err:    err instanceof Error ? err.message : String(err),
        });
      });
  });
}
