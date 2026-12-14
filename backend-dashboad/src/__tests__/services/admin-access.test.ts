import { describe, expect, it } from "vitest";
import { canAccessAdminRoute } from "../../admin/shared/adminAccess.js";
import { planBillingIntervals, subscriptionPeriodEnd } from "../../services/subscription-period.js";

describe("platform admin access", () => {
  it("limits payment correction lookup and writes to Platform and Finance", () => {
    const path = "/hybrid-billing/shop/payment-corrections";
    for (const method of ["GET", "POST"]) {
      expect(canAccessAdminRoute("platform", method, path)).toBe(true);
      expect(canAccessAdminRoute("finance", method, path)).toBe(true);
      expect(canAccessAdminRoute("operations", method, path)).toBe(false);
      expect(canAccessAdminRoute("support", method, path)).toBe(false);
    }
  });

  it("restricts the renewal queue to Platform and Finance admins", () => {
    const path = "/subscriptions/hybrid-renewals";
    expect(canAccessAdminRoute("platform", "GET", path)).toBe(true);
    expect(canAccessAdminRoute("finance", "GET", path)).toBe(true);
    expect(canAccessAdminRoute("operations", "GET", path)).toBe(false);
    expect(canAccessAdminRoute("support", "GET", path)).toBe(false);
  });

  it("allows operations to onboard shops while limiting billing and platform actions", () => {
    expect(canAccessAdminRoute("operations", "POST", "/leads/lead/confirm-invite")).toBe(true);
    expect(canAccessAdminRoute("operations", "PATCH", "/shops/shop")).toBe(true);
    expect(canAccessAdminRoute("operations", "PUT", "/plans/shop")).toBe(false);
    expect(canAccessAdminRoute("operations", "GET", "/audit-logs")).toBe(false);
  });

  it("allows finance to manage subscriptions and payouts within its role", () => {
    expect(canAccessAdminRoute("finance", "PUT", "/plans/shop")).toBe(true);
    expect(canAccessAdminRoute("finance", "POST", "/payments/payouts/payout/approve")).toBe(true);
    expect(canAccessAdminRoute("finance", "GET", "/plans/definitions")).toBe(true);
    expect(canAccessAdminRoute("finance", "GET", "/finance/shops")).toBe(true);
    expect(canAccessAdminRoute("finance", "GET", "/shops")).toBe(false);
    expect(canAccessAdminRoute("finance", "POST", "/PLANS/DEFINITIONS")).toBe(false);
    expect(canAccessAdminRoute("finance", "GET", "/payments/platform-settings")).toBe(false);
    expect(canAccessAdminRoute("finance", "POST", "/hybrid-billing/shop/payments")).toBe(true);
    expect(canAccessAdminRoute("finance", "GET", "/hybrid-pricing")).toBe(true);
    expect(canAccessAdminRoute("finance", "POST", "/hybrid-pricing")).toBe(false);
    expect(canAccessAdminRoute("platform", "POST", "/hybrid-pricing")).toBe(true);
    expect(canAccessAdminRoute("operations", "POST", "/hybrid-billing/shop/payments")).toBe(false);
    expect(canAccessAdminRoute("support", "POST", "/payments/payouts/payout/approve")).toBe(false);
  });

  it("limits support to support actions and read-only orders, and reserves team access for platform admins", () => {
    expect(canAccessAdminRoute("support", "PATCH", "/support/ticket")).toBe(true);
    expect(canAccessAdminRoute("support", "GET", "/orders")).toBe(true);
    expect(canAccessAdminRoute("support", "PATCH", "/orders/order")).toBe(false);
    expect(canAccessAdminRoute("support", "PATCH", "/orders/order/case")).toBe(true);
    expect(canAccessAdminRoute("support", "PATCH", "/orders/order/case/extra")).toBe(false);
    expect(canAccessAdminRoute("finance", "PATCH", "/orders/order/case")).toBe(false);
    expect(canAccessAdminRoute("support", "GET", "/team")).toBe(false);
    expect(canAccessAdminRoute(undefined, "GET", "/profile")).toBe(false);
    expect(canAccessAdminRoute("platform", "PATCH", "/team/member")).toBe(true);
  });
});

describe("subscription periods", () => {
  it("gets the configured billing intervals without using the plan ID", () => {
    expect(planBillingIntervals({ monthly: 0, yearly: 4000, lifetime: 0 })).toEqual(["yearly"]);
    expect(planBillingIntervals({ monthly: 100, yearly: 1000, lifetime: 0 })).toEqual(["monthly", "yearly"]);
  });

  it("keeps month-end dates in the intended month and lifetime subscriptions open-ended", () => {
    expect(subscriptionPeriodEnd(new Date("2026-01-31T12:00:00Z"), "monthly")?.toISOString())
      .toBe("2026-02-28T12:00:00.000Z");
    expect(subscriptionPeriodEnd(new Date("2024-02-29T12:00:00Z"), "yearly")?.toISOString())
      .toBe("2025-02-28T12:00:00.000Z");
    expect(subscriptionPeriodEnd(new Date("2026-01-31T12:00:00Z"), "lifetime")).toBeNull();
  });
});
