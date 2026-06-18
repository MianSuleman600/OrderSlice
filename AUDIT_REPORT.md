# 🍕 OrderSlice — Complete Platform Audit Report

## MVP → Next Level Transition Roadmap

**Audit Date:** June 16, 2026  
**Auditor:** ZCode AI Agent  
**Project:** Multi-Vendor Pizza Ordering Platform  
**Tech Stack:** Next.js 16 + React 19 (customer-app, shop-admin, shop-dashboard) · Express 5 + Prisma 7 + Postgres + BullMQ + Socket.io + Supabase Auth (backend)  
**Test Results:** ✅ 196/196 tests passing (13 test files)  

---

## Table of Contents

1. [Architecture Overview](#1-architecture-overview)
2. [Backend Audit — Logic, Security, Edge Cases](#2-backend-audit)
3. [Customer App Audit (End User)](#3-customer-app-audit)
4. [Shop Dashboard Audit (Shop Owner)](#4-shop-dashboard-audit)
5. [Shop Admin Audit (Platform Owner)](#5-shop-admin-audit)
6. [Missing Features — What's Needed for Next Level](#6-missing-features)
7. [Priority Roadmap — MVP → Next Level](#7-priority-roadmap)

---

## 1. Architecture Overview

### 1.1 Microservice-like Frontend Architecture
| App | Purpose | Tech |
|-----|---------|------|
| `customer-app` (Next.js 16, port 3000) | End-user ordering, tracking | TanStack Query, Socket.io-client, Framer Motion, Firebase, Supabase |
| `shop-dashboard` (Next.js 16, port 3001) | Shop owner management (kitchen, menu, inventory) | Recharts, dnd-kit, Socket.io-client, Supabase |
| `shop-admin` (Next.js 16, port 3002) | Platform admin (approve shops, payouts, reports) | Recharts, Supabase |
| `backend-dashboad` (Express 5, port 4000) | Central API server | Prisma 7, BullMQ, Socket.io, Redis, Firebase Admin |

### 1.2 Security Infrastructure (Well-implemented ✅)
- **Auth:** Supabase JWT → cookie-based (`admin_access_token`, `owner_access_token`, `customer_access_token`) with role-based middleware chain
- **CSRF:** Double-submit cookie pattern (`csrf_token` cookie + `x-csrf-token` header) with webhook exemptions
- **CORS:** Origin allowlist (not wildcard) with Vercel preview pattern matching
- **Helmet:** Strict CSP, HSTS in prod, X-Frame deny
- **Rate Limiting:** Per-route (e.g., 10 orders/min per user)
- **Payment Encryption:** AES-encrypted gateway credentials with `PAYMENT_ENCRYPTION_KEY` (min 32 chars)

---

## 2. Backend Audit

### 2.1 ✅ STRENGTHS (What's Done Right)

#### Price Integrity — Server-Side Recomputation
**Proof:** `backend-dashboad/src/customer/cart/cart.service.ts:16-19`
```typescript
// Pricing & naming are ALWAYS derived server-side from the DB (scoped to the
// shop) — the client never supplies unitPrice/name/sizeName. This prevents
// price tampering: order totals are later re-derived from the same source.
```

The cart service resolves menu items, variants, and modifier prices entirely from the database. The checkout flow (`orders.service.ts:141-177`) **re-derives** all prices from live DB data, ignoring the cart snapshot entirely.

#### Payment Amount Verification
**Proof:** `backend-dashboad/src/features/payments/payment.service.ts:88-109`
```typescript
// The order MUST belong to this shop (prevents an owner from initiating a
// payment that references another shop's order) and the charged amount MUST
// equal the server-side order total (prevents a client-supplied `amount`
// from under/over-charging).
if (Math.abs(Math.round(amount * 100) - Math.round(orderTotal * 100)) > 0) {
  throw new AppError(`Payment amount mismatch...`, 400, "AMOUNT_MISMATCH");
}
```

#### Webhook Signature Verification + Amount Reconciliation
**Proof:** `backend-dashboad/src/features/payments/webhook.service.ts:17-32`
The `gatewayAmountMatches()` function reconciles gateway-reported amounts against stored amounts. JazzCash reports in paisa (minor units), EasyPaisa in rupees (major units) — correctly handled.

#### Idempotent Order Creation
**Proof:** `backend-dashboad/src/customer/orders/orders.service.ts:59-69, 416-432`
Fast-path check + DB unique constraint on `idempotencyKey` + P2002 catch returns existing order.

#### Order Status State Machine
**Proof:** `backend-dashboad/src/features/orders/orders.enums.ts:35-45`
```typescript
export const ALLOWED_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  [OrderStatus.new]:        [OrderStatus.accepted, OrderStatus.rejected, OrderStatus.cancelled],
  [OrderStatus.accepted]:   [OrderStatus.preparing,  OrderStatus.cancelled],
  [OrderStatus.preparing]:  [OrderStatus.ready,      OrderStatus.cancelled],
  [OrderStatus.ready]:      [OrderStatus.dispatched, OrderStatus.delivered, OrderStatus.cancelled],
  [OrderStatus.dispatched]: [OrderStatus.delivered,  OrderStatus.cancelled],
  [OrderStatus.delivered]:  [],
  [OrderStatus.cancelled]:  [],
};
```
No invalid transitions possible (e.g., can't deliver a cancelled order).

#### Auth Middleware Chain — Proper RBAC
**Proof:** `backend-dashboad/src/loaders/routes.ts:77-102`
```
Customer routes: authenticate → requireRole("customer") → requireVerifiedCustomer
Admin routes:    authenticate → requireRole("admin")
Owner routes:    authenticate → requireRole("owner") → requireShop
```
All protected. Public routes only for shops browsing, auth, webhooks, and reviews.

#### Socket.io Authentication
**Proof:** `backend-dashboad/src/core/realtime/socketServer.ts:41-91`
Socket connections validated via Supabase `getUser(token)`. Users are joined to scoped rooms: `shop:{shopId}`, `customer:{customerId}`, `admin`. No cross-shop room access possible.

#### CSRF Protection
**Proof:** `backend-dashboad/src/middleware/csrf.ts:36-47`
Webhook/payment-return endpoints properly exempted. Auth endpoints exempted (login can't pre-fetch CSRF token). All other state-changing requests require matching double-submit token.

---

### 2.2 🔴 CRITICAL Issues

#### C-01: Platform Admin Settings — Race Condition on Cache Update
**Severity:** CRITICAL  
**File:** `backend-dashboad/src/admin/shared/admin.store.ts:41-61`  
**Proof:**
```typescript
export const updatePlatformAdminState = async (nextState) => {
  const existing = await prisma.platformSettings.findFirst({ ... });
  const merged = { ...(cachedState ?? defaults), ...nextState };
  cachedState = { ...merged };  // ← Cache updated BEFORE DB write

  if (existing) {
    await prisma.platformSettings.update({ ... });  // ← Can fail
  } else {
    await prisma.platformSettings.create({ ... });  // ← Race: two concurrent creates
  }
  return { ...merged };
};
```
**Problem:** 
1. Two admin requests updating settings simultaneously → `findFirst` returns null for both → both `create` → duplicate settings rows or DB unique constraint violation.
2. Cache is set before DB commit → if DB write fails, cache holds phantom state.

**Solution:**
```typescript
// Use upsert instead of find + conditional create/update
await prisma.platformSettings.upsert({
  where: { id: 'singleton' },  // Add a singleton ID pattern
  update: merged,
  create: { id: 'singleton', ...merged },
});
cachedState = { ...merged };  // Set cache AFTER successful DB write
```

#### C-02: Subscription Order Count — Non-Atomic Increment
**Severity:** CRITICAL  
**File:** `backend-dashboad/src/customer/orders/orders.service.ts:370-374`  
**Proof:**
```typescript
await tx.subscription.upsert({
  where:  { shopId: cart.shopId },
  update: { orderCount: { increment: 1 } },
  create: { shopId: cart.shopId, planId: "monthly", status: "active", orderCount: 1 },
});
```
**Problem:** This runs inside a Prisma interactive transaction, which is good. However, the `QuotaService.assertOrderAllowed()` check runs BEFORE the transaction (line 286). Two concurrent orders can both pass the quota check, then both increment inside their respective transactions. If the quota is enforced by `orderCount` in the subscription, both will exceed it.

**Solution:** Move the quota check INSIDE the transaction as a conditional check:
```typescript
const sub = await tx.subscription.findUnique({ where: { shopId: cart.shopId } });
const planDef = await PlanService.getById(sub?.planId ?? "monthly");
const maxOrdersPerDay = planDef?.monthlyOrderLimit ?? 50;
if (sub && sub.orderCount >= maxOrdersPerDay) {
  throw new AppError("Shop has reached monthly order limit", 429, "QUOTA_EXCEEDED");
}
```

#### C-03: Payout Double-Processing Race (Edge Case)
**Severity:** HIGH → CRITICAL at scale  
**File:** `backend-dashboad/src/features/payments/payment.service.ts:403-407`  
**Proof:**
```typescript
const claimed = await prisma.payoutRequest.updateMany({
  where: { id: payoutId, status: "pending" },
  data:  { status: "processing", updatedAt: new Date() },
});
if (claimed.count === 0) throw new AppError("Payout was already claimed...", 409);
```
This is actually **well-handled** — uses `updateMany` with `status: "pending"` filter as an atomic claim. Two admins clicking simultaneously → only one wins. ✅ Downgraded to **verification passed**.

**But the `rejectPayout` method (line 425-439) lacks this atomic claim pattern:**
```typescript
async rejectPayout(payoutId: string, reason: string) {
  const payout = await prisma.payoutRequest.findUnique({ where: { id: payoutId } });
  if (!payout) throw new AppError("Payout not found", 404);
  if (payout.status !== "pending") { throw new AppError(...); }  // ← TOCTOU race
  return PaymentRepository.updatePayout(payoutId, { status: "cancelled", notes: reason });
}
```
**Solution:** Same `updateMany` pattern as `approvePayout`:
```typescript
const claimed = await prisma.payoutRequest.updateMany({
  where: { id: payoutId, status: "pending" },
  data:  { status: "cancelled", notes: reason, updatedAt: new Date() },
});
if (claimed.count === 0) throw new AppError("Payout already processed", 409);
```

---

### 2.3 🟡 HIGH Issues

#### H-01: Loyalty Discount Applied to `totalAmount` but Delivery Fee/Tax Computed on `subtotal`
**Severity:** HIGH  
**File:** `backend-dashboad/src/customer/orders/orders.service.ts:240-257`  
**Proof:**
```typescript
const preDiscountTotal = Math.round((subtotal + deliveryFee + taxAmount) * 100) / 100;  // line 240
let loyaltyDiscount = 0;
// ... loyaltyRedeem computed from preDiscountTotal (line 248-255)
const totalAmount = Math.round((preDiscountTotal - loyaltyDiscount) * 100) / 100;  // line 257
```
**Problem:** This is actually correct — loyalty discount is subtracted from the grand total including delivery fee and tax. However, the **front-end cart** (`customer-app/app/cart/page.tsx:258-275`) computes:
```typescript
const computedTotal = cartTotal + computedDeliveryFee + computedTax + computedPlatformFee;  // line 258
const finalTotal = Math.max(0, Math.round((computedTotal - appliedLoyaltyDiscount) * 100) / 100);  // line 275
```
This matches the backend. ✅ But the `redeemPoints` sent to backend is `loyaltyRedeem.balance` (line 341) instead of `loyaltyRedeem.effectivePoints`:
```typescript
redeemPoints: usePoints && loyaltyRedeem ? loyaltyRedeem.balance : undefined,  // line 341
```
**This sends the ENTIRE points balance, not the effective capped amount.** The backend `LoyaltyService.previewRedemption` (line 248) correctly caps it, so this is not exploitable — but it's wasteful/unclear. **Fix:** Send `loyaltyRedeem.effectivePoints`.

#### H-02: `password: "supabase-managed"` Hardcoded for New Users
**Severity:** HIGH (security hygiene)  
**File:** `backend-dashboad/src/core/auth/auth.identity.ts:80`  
**Proof:**
```typescript
const user = await prisma.user.create({
  data: {
    email,
    role,
    password: "supabase-managed",  // ← Hardcoded password string
    ...
  },
});
```
**Problem:** If the database ever gets queried for `password` (e.g., debugging, admin panel), "supabase-managed" looks like an actual password hash. If Supabase is ever bypassed or someone tries password login, this string could be used. It also doesn't follow password hashing conventions.

**Solution:** Use a random UUID or explicit `null` if the schema allows, or hash it: `password: await hash(randomBytes(32).toString('hex'))`. Or better — mark the User model with a `passwordHash` field and an `authProvider` field.

#### H-03: Role Inferred from URL, Not Token — Potential Bypass
**Severity:** HIGH (defense-in-depth)  
**File:** `backend-dashboad/src/core/auth/auth.middleware.ts:27-39`  
**Proof:**
```typescript
function inferExpectedRoleFromRequest(req: Request): UserRole {
  const url = (req.originalUrl ?? req.url ?? "").toLowerCase();
  if (url.startsWith("/api/v1/customer/") || url.startsWith("/customer/")) {
    return "customer";
  }
  if (url.startsWith("/api/v1/admin/") || url.startsWith("/admin/")) {
    return "admin";
  }
  return "owner";  // ← Default fallback
}
```
**Problem:** The role is inferred from the URL path, then the JWT is validated against that role. If someone crafts a URL like `/api/v1/customer/orders/...` with an admin token, it'll be rejected because `userRole !== expectedRole` (line 106-108). This is actually **correct** — the check at line 106 prevents cross-role access. However, the `resolveAccessToken` (line 41-45) reads from a **role-specific cookie**:
```typescript
const ACCESS_COOKIE_BY_ROLE: Record<UserRole, string> = {
  admin: "admin_access_token",
  owner: "owner_access_token",
  customer: "customer_access_token",
};
```
A customer visiting `/api/v1/admin/...` would need an `admin_access_token` cookie. Since cookies are set only on login for that role, this is **safe**. However, if someone manually sets the wrong cookie, they'd get "Session role mismatch" (401). **Verdict:** Correct but worth documenting. Add an explicit log for mismatched role attempts.

#### H-04: Notification `toISOString()` Crash in Tests (Silent in Prod)
**Severity:** HIGH  
**File:** `backend-dashboad/src/customer/notifications/notifications.service.ts:131`  
**Proof (from test stderr):**
```
TypeError: Cannot read properties of undefined (reading 'toISOString')
    at CustomerNotificationsService.sendOrderStatusToCustomer (...notifications.service.ts:131:38)
```
**Problem:** `created.createdAt` is undefined when the Prisma mock doesn't return the full shape. In production this won't happen (Prisma always returns `createdAt`), but it indicates the notification creation can fail silently for a customer — the error is caught and logged (line 154-156), which means the customer may not receive push notification for their order. The in-app notification IS created (line 109-120) before the push step.

**Solution:** Add a null-check before calling `.toISOString()`:
```typescript
createdAt: created.createdAt?.toISOString() ?? new Date().toISOString(),
```

#### H-05: Order `dealSnapshot` Passed from Client Without DB Validation
**Severity:** HIGH  
**File:** `backend-dashboad/src/customer/cart/cart.service.ts:55-67`  
**Proof:**
```typescript
return CartRepository.createCartItem({
  ...
  dealSnapshot: data.dealSnapshot ?? null,  // ← Client-supplied snapshot!
  name: deal.title,                          // ← DB-derived name ✅
  unitPrice: Number(deal.dealPrice),         // ← DB-derived price ✅
  ...
});
```
**Problem:** `dealSnapshot` (array of menuItem name/price/quantity) is passed directly from the client into the database. While the `name` and `unitPrice` come from the DB-validated `deal` record, the `dealSnapshot` content is **not validated**. A malicious client could inject arbitrary data (long strings, special characters) into the snapshot JSON. This is stored in the cart item and later copied to order items during checkout.

**Solution:** Validate dealSnapshot structure with Zod:
```typescript
const dealSnapshotSchema = z.array(z.object({
  menuItemId: z.string(),
  name: z.string().max(200),
  quantity: z.number().min(1).max(20),
  unitPrice: z.number().min(0),
  variantName: z.string().max(100).optional(),
}));
const validatedSnapshot = data.dealSnapshot ? dealSnapshotSchema.parse(data.dealSnapshot) : null;
```

#### H-06: Refunds Not Supported — `throw new AppError("Refunds not supported", 400)`
**Severity:** HIGH (business-critical missing feature)  
**File:** `backend-dashboad/src/features/payments/payment.service.ts:297-299`  
**Proof:**
```typescript
async refundPayment(transactionId: string, amount?: number, shopId?: string) {
  ...
  throw new AppError("Refunds not supported", 400);
}
```
**Problem:** If a customer complains about a bad order or a shop needs to issue a refund for an online payment, **there is no mechanism**. The JazzCash and EasyPaisa APIs both support refund endpoints. Without this, the platform accumulates liability — customers paid but got bad food with no recourse.

**Solution:** Implement `refundPayment` using the JazzCash EasyPaisa refund APIs. At minimum:
1. Admin-initiated refund flow (admin processes dispute → calls gateway refund API)
2. Automatic refund on shop-cancelled online-payment orders (optional)
3. Partial refund support

---

### 2.4 🟠 MEDIUM Issues

#### M-01: `platformFee` Always Zero — Commission Model Incomplete
**Severity:** MEDIUM  
**File:** `backend-dashboad/src/customer/orders/orders.service.ts:237-239`  
**Proof:**
```typescript
const platformFee = 0;
// (customer does NOT see platform fee — it is deducted from shop payout)
```
**Problem:** Platform commission (`ADMIN_COMMISSION_AMOUNT` env var, default Rs. 10) is set in docker-compose but never used in order creation. The `getAvailableBalance` method DOES deduct `platformFee` from shop balance (line 325-326), but the `platformFee` field on orders is always 0.

**Solution:** Calculate commission per order (percentage or flat) and store it on the Order record:
```typescript
const commissionRate = Number(settings?.commissionRate ?? 0.05); // 5% default
const platformFee = Math.round(subtotal * commissionRate * 100) / 100;
```

#### M-02: No Pagination Limit Enforcement on Several Endpoints
**Severity:** MEDIUM  
**Files:** Multiple controllers  
**Problem:** While `getOrders` has a `limit` parameter (default 20), there's no hard cap. A client could request `limit=999999` causing a massive DB query. Same for admin `listShops`, `getOrders`, `getAllTransactions`.

**Solution:** Enforce `Math.min(limit, 100)` in all list endpoints.

#### M-03: Email Linking in `findOrCreateUser` — Account Takeover Risk
**Severity:** MEDIUM  
**File:** `backend-dashboad/src/core/auth/auth.identity.ts:64-73`  
**Proof:**
```typescript
// 3. Lookup by email
if (email) {
  const byEmail = await prisma.user.findUnique({
    where: { email },
    select: { id: true, email: true, role: true },
  });
  if (byEmail) {
    await createIdentity(provider, providerUserId, byEmail.id, email);
    return { ...byEmail, isNew: false };
  }
}
```
**Problem:** If User A signs up as "customer" with `alice@gmail.com`, and later an admin invites `alice@gmail.com` as a "shop owner", the email lookup will link the new identity to the EXISTING customer account — giving the shop owner role access to a customer account, or vice versa. The role is not verified in this path.

**Solution:** When linking by email, also verify the role matches, or create a new User if roles differ:
```typescript
if (byEmail && byEmail.role === role) {
  // Same role — safe to link
} else if (byEmail) {
  // Different role — create new user
}
```

#### M-04: Swagger UI Exposed in Production
**Severity:** MEDIUM  
**File:** `backend-dashboad/src/loaders/routes.ts:104-106`  
**Proof:**
```typescript
app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(swaggerSpec));
app.get("/api-docs.json", (_req, res) => res.json(swaggerSpec));
```
**Problem:** Swagger is always mounted — no environment check. In production, this exposes the entire API surface to anyone.

**Solution:**
```typescript
if (!env.isProd) {
  app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(swaggerSpec));
}
```

#### M-05: `JWT_SECRET` Default Is Weak
**Severity:** MEDIUM  
**File:** `backend-dashboad/src/config/env.ts:32`  
**Proof:**
```typescript
JWT_SECRET: z.string().default("dev-secret-change-me"),
```
**Problem:** The JWT secret has a fallback default. In production, if `JWT_SECRET` is not set, the app boots with a guessable secret. Supabase manages auth tokens (this JWT_SECRET may not be actively used for signing), but it's still a risk if any part of the system uses it.

**Solution:** Mark as required in production:
```typescript
JWT_SECRET: env.isProd 
  ? z.string().min(32, "JWT_SECRET must be ≥32 chars in production")
  : z.string().default("dev-secret-change-me"),
```

#### M-06: Cart `deleteCartItemsByShop` — Naming Mismatch with Usage
**Severity:** MEDIUM  
**File:** `backend-dashboad/src/customer/cart/cart.service.ts:199`  
**Proof:**
```typescript
const result = await CartRepository.deleteCartItemsByShop(cart.id, itemId);
```
The function is named `deleteCartItemsByShop` but called with `(cartId, itemId)` — this looks like it deletes a specific item, not "items by shop". The naming is confusing and could mask bugs in the repository layer.

**Solution:** Rename to `deleteCartItemById(cartId, itemId)` for clarity, or verify the repository actually deletes only the targeted item.

---

### 2.5 🟢 LOW Issues

#### L-01: Customer Socket Not Joined by `customerId` When Token Has No `customerId` Metadata
**File:** `backend-dashboad/src/core/realtime/socketServer.ts:104-108`  
**Severity:** LOW  
If a customer's JWT doesn't have `customerId` in metadata, they fall back to joining `customer:${user.id}` (Supabase UID). But the order emitter may emit to `customer:${customerId}` (internal DB ID). This mismatch means some customers won't receive real-time order updates.

**Solution:** In the `authenticate` middleware (line 193-196), `customerId` is already resolved from DB. Ensure it's propagated to socket connections too.

#### L-02: No Request Timeout on Payment Initiation
**File:** `backend-dashboad/src/features/payments/payment.service.ts:132-144`  
The gateway `initiatePayment` call has no timeout. If JazzCash/EasyPaisa API hangs, the request could block forever. The global 30s timeout applies, but payment gateways may need longer.

**Solution:** Add explicit `AbortController` with 45s timeout for payment API calls.

#### L-03: `console.warn` Used for Inventory Reservation Failures
**File:** `backend-dashboad/src/customer/orders/orders.service.ts:362-367`  
Inventory reservation failure is only logged as a warning. The order is still created. This means orders can be placed for out-of-stock items.

**Solution:** Make configurable — allow shop to set `strictInventory: true` (fail order if stock insufficient) vs current soft mode.

---

## 3. Customer App Audit (End User)

### 3.1 Pages & Features Inventory
| Page | Route | Status |
|------|-------|--------|
| Home / Shop List | `/` | ✅ Good |
| Login | `/login` | ✅ Good |
| Auth Callback (OAuth) | `/auth/callback` | ✅ Present |
| Shop Interior (Menu) | `/shop/[slug]` | ✅ Present |
| Item Detail + Modifiers | `/shop/[slug]/item/[itemId]` | ✅ Present |
| Cart + Checkout | `/cart` | ✅ Excellent |
| Order Success | `/order-success` | ✅ Present |
| Order History | `/orders` | ✅ Present |
| Order Detail (Real-time Tracking) | `/orders/[orderId]` | ✅ Excellent |
| Profile | `/profile` | ✅ Present |
| Saved / Stash | `/stash` | ✅ Present |
| Notifications | `/notifications` | ✅ Present |
| Support | `/support` | ✅ Present |
| Privacy / Terms | `/privacy`, `/terms` | ✅ Present |
| Reset Password | `/customer/reset-password` | ✅ Present |
| Error / Loading / 404 | Global | ✅ All present |

### 3.2 ✅ What's Excellent

#### Cart Page — World-Class UX
**File:** `customer-app/app/cart/page.tsx`

- **Undo on Remove:** 3-second countdown before permanent delete (line 118-141) — follows Google Material Design's "undo" pattern
- **Quantity Controls:** Hard-capped at 20 (line 200-201), `disabled:opacity-30` visual feedback
- **Loyalty Points Toggle:** Real-time point redemption with `useMemo` (line 263-272)
- **Gateway Availability Check:** Fetches available payment methods from API (line 282-303)
- **Below-Minimum Warning:** Amber alert with shortfall amount (line 500-507)
- **Step Indicator:** Visual checkout progress bar (line 537-551)
- **Dine-in / Delivery / Takeaway:** Order type selector with clear icons
- **Table Picker:** For dine-in orders with real table availability
- **Mobile Number Validation:** For JazzCash/EasyPaisa with regex (line 412-413)
- **Loading Skeletons:** CartSkeleton component (line 214-222)
- **Empty States:** Full CTA for empty cart (line 373-381)
- **Accessibility:** `aria-label`, `aria-pressed`, `role="alert"`, `role="progressbar"` throughout

#### Order Detail — Real-Time Live Tracking
**File:** `customer-app/app/orders/[orderId]/page.tsx`

- **Socket.io Reconnection Status:** Live/reconnecting badge with pulsing green dot (line 166-174)
- **Order Timeline:** Step-by-step visual progress (line 250-289)
- **Payment MPIN Overlay:** Full-screen loading state during mobile wallet payment (line 462-479)
- **Payment Instructions:** Step-by-step guide for JazzCash MPIN flow (line 530-551)
- **WhatsApp Receipt Share:** Digital receipt with WhatsApp/email sharing (line 586-651)
- **Confirm Delivery Card:** Customer can confirm receipt (line 292)
- **Order Review Card:** Post-delivery review prompt (line 294)
- **Order Comments:** Customer-shop communication thread (line 296)

#### Home Page — Discoverability
**File:** `customer-app/app/page.tsx`

- **Hero Section:** Animated with Framer Motion
- **Location Context:** GPS-based location detection
- **Cuisine Filters:** Dynamic filter chips
- **Search:** Deferred value for performance
- **Shop Cards:** Skeleton loading states

### 3.3 🟡 Issues

#### CU-01: No Checkout Confirmation Dialog
**Severity:** MEDIUM  
**File:** `customer-app/app/cart/page.tsx:333-343`  
**Problem:** Clicking "Place Order" immediately fires the mutation. There's no "Are you sure?" confirmation, especially for large orders. Per **Error Prevention** (Nielsen's Heuristic 5), high-impact actions should have a confirmation step.

**Solution:** Add a confirmation dialog showing: order total, items count, delivery address summary, payment method, and estimated time.

#### CU-02: No Offline/Network Error Handling on Cart Page
**Severity:** MEDIUM  
**File:** `customer-app/app/cart/page.tsx`  
**Problem:** If the network is disconnected and user clicks "Place Order", the mutation will fail with a generic error. No offline banner, no retry prompt.

**Solution:** Add a `useOnlineStatus()` hook that shows a top banner: "You're offline — order cannot be placed" and disables the checkout button.

#### CU-03: Order Notes maxLength 400 But No Character Counter
**Severity:** LOW  
**File:** `customer-app/app/cart/page.tsx:708-711`  
**Proof:**
```tsx
<textarea
  ...
  maxLength={400}
  className="w-full resize-none rounded-xl ..."
/>
```
**Problem:** User has no idea they're approaching the limit. Per **Visibility of System Status** (Nielsen's Heuristic 1), show remaining characters.

**Solution:** Add `{orderNotes.length}/400` counter below the textarea.

#### CU-04: Socket Reconnect Doesn't Trigger Initial Data Refetch
**Severity:** LOW  
**File:** `customer-app/app/orders/[orderId]/page.tsx:90-97`  
**Problem:** When socket reconnects, `handleConnect` only updates the `liveStatus` badge. It doesn't invalidate the order query, so if the order status changed while disconnected, the user sees stale data until they manually refresh.

**Solution:** Add `queryClient.invalidateQueries({ queryKey: ['customer-order', orderId] })` in `handleConnect`.

#### CU-05: No Estimated Delivery Time Shown
**Severity:** MEDIUM  
**Problem:** The cart shows "Est. 15 min prep time" but no estimated total delivery time. Customers care about "when will my food arrive?" — prep + delivery.

**Solution:** Add: "Est. delivery: 15 min prep + 20 min delivery ≈ 35 min"

#### CU-06: No "Add More Items" CTA in Cart
**Severity:** LOW  
**File:** `customer-app/app/cart/page.tsx`  
**Problem:** User can't easily go back to the shop menu from the cart to add more items. The "Browse shops" link in the empty state exists, but when the cart has items, the only way back is the back arrow or navigating away.

**Solution:** Add "Add more from [Shop Name]" link above the checkout button.

#### CU-07: Payment Label Hardcoded as "JazzCash Wallet Number"
**Severity:** LOW  
**File:** `customer-app/app/orders/[orderId]/page.tsx:503`  
**Proof:**
```tsx
<label htmlFor="wallet-mobile" ...>JazzCash Wallet Number</label>
```
**Problem:** This label says "JazzCash" even when paying via EasyPaisa. Should be dynamic.

**Solution:** Use `paymentType === 'jazzcash' ? 'JazzCash Wallet Number' : 'EasyPaisa Account Number'`.

---

## 4. Shop Dashboard Audit (Shop Owner)

### 4.1 Pages Inventory
| Page | Route | Purpose |
|------|-------|---------|
| Login / Register / Forgot Password | `/(auth)/*` | Shop owner auth |
| Onboarding | `/onboarding` | New shop setup wizard |
| Onboarding Pending | `/onboarding-pending` | Awaiting admin approval |
| Dashboard Overview | `/dashboard` | Revenue, orders, stats |
| Orders (Table + Kanban) | `/dashboard/orders` | **Order management — CORE** |
| Order Detail | `/dashboard/orders/[orderId]` | Individual order view |
| Menu Management | `/dashboard/menu` | Categories + Items CRUD |
| Category Items | `/dashboard/menu/[categoryId]` | Items within category |
| Inventory | `/dashboard/inventory` | Stock management |
| Recipes | `/dashboard/inventory/recipes` | Recipe engine |
| Tables | `/dashboard/tables` | Dine-in table management |
| Deals | `/dashboard/deals` | Promotions/deals |
| Banners | `/dashboard/banners` | Shop banners |
| Loyalty | `/dashboard/loyalty` | Loyalty program config |
| Payments | `/dashboard/payments` | Payment gateway config |
| Transactions | `/dashboard/transactions` | Transaction history |
| Reports | `/dashboard/reports` | Analytics |
| Profile | `/dashboard/profile` | Shop settings |
| Settings | `/dashboard/settings` | Operating hours, etc. |
| Support | `/dashboard/support` | Help/tickets |
| Notifications | `/admin/notifications` | View/send notifications |
| Activity | `/dashboard/activity` | Activity log |

### 4.2 ✅ Strengths

#### Orders Page — Dual View (Table + Kanban)
**File:** `shop-dashboard/src/features/orders/components/OrdersPageContent.tsx`

- **Live Orders via Socket.io:** `useLiveOrders(shop?.id)` with connection status indicator (line 38)
- **Kanban Board View:** Visual drag-style order progression
- **Table View:** For power users who prefer data density
- **URL-driven Filters:** Status, type, search persisted in URL (line 44-66)
- **Connection Status:** `Wifi`/`WifiOff` icon showing socket state

#### Complete Feature Coverage
The shop dashboard has ALL necessary features for a pizza shop: menu CRUD, inventory with recipes, table management for dine-in, loyalty program, payment gateway configuration, analytics, and activity tracking. This is beyond MVP — it's a full operational tool.

### 4.3 🟡 Issues

#### SD-01: No Sound Alert for New Orders
**Severity:** CRITICAL (Kitchen Operations)  
**Problem:** When a new order arrives, the shop dashboard receives a socket event and updates the UI. But there's **no audible alert**. In a busy pizza kitchen, the staff may not be looking at the screen constantly. Orders could sit unnoticed for minutes.

**Solution:** Add a configurable sound notification using the Web Audio API:
```typescript
// On receiving new order socket event
const audio = new Audio('/sounds/new-order.mp3');
audio.play();
```
Also consider: browser notification API for background tab visibility.

#### SD-02: No Auto-Refresh / Polling Fallback When Socket Disconnects
**Severity:** HIGH  
**Problem:** If Socket.io disconnects and can't reconnect, the orders page shows a "WifiOff" icon but doesn't fall back to polling. In unstable network conditions (common in Pakistan), orders could be missed entirely.

**Solution:** Add polling fallback:
```typescript
useEffect(() => {
  if (connectionStatus === 'disconnected') {
    const interval = setInterval(() => {
      queryClient.invalidateQueries({ queryKey: ['shop-orders'] });
    }, 15_000); // Poll every 15s when socket is down
    return () => clearInterval(interval);
  }
}, [connectionStatus]);
```

#### SD-03: No Bulk Order Status Update
**Severity:** MEDIUM  
**Problem:** If 5 orders are in "new" status, the shop owner must accept each one individually. There's no "Accept All New Orders" button.

**Solution:** Add bulk action toolbar for accepting multiple new orders at once.

#### SD-04: Order Not Found — No Kitchen Error State
**Severity:** LOW  
**Problem:** If an order is deleted or the shop owner clicks an invalid order link, there's likely a generic error or redirect. No "this order was cancelled/deleted" specific state.

#### SD-05: No Order Timer / SLA Indicator
**Severity:** MEDIUM  
**Problem:** No visual indicator showing how long an order has been in each status. For food delivery, time is critical. Shop owners need to see "Order #123 has been in 'accepted' for 12 minutes" to prioritize.

**Solution:** Add elapsed time badges: "⏱ 5m", "⏱ 12m (overdue)" with color coding (green < 10m, amber < 20m, red > 20m).

#### SD-06: No Offline Indicator / Data Caching Strategy
**Severity:** MEDIUM  
**Problem:** If the shop dashboard is loaded and then loses connection, menu editing and other operations will fail silently. No "you're offline" banner.

**Solution:** Implement `navigator.onLine` detection with a persistent offline banner component.

#### SD-07: Onboarding Flow — No Progress Indicator
**Severity:** LOW  
**Problem:** The onboarding page exists but there's no indication of how many steps remain or what's required.

**Solution:** Add a step wizard with progress: 1) Shop Info → 2) Menu Setup → 3) Operating Hours → 4) Payment Config → 5) Launch.

---

## 5. Shop Admin Audit (Platform Owner)

### 5.1 Features Inventory
| Feature | Purpose |
|---------|---------|
| Overview | Platform-wide stats (revenue, shops, orders) |
| Shops | Approve/suspend/reject shops, manage settings |
| Orders | All orders across all shops (control center) |
| Invitations | Invite shop owners via email |
| Leads | Shop signup requests |
| Finance | Payout requests, revenue breakdown |
| Payments | Payment overview |
| Reports | Platform-wide analytics |
| Support | Customer/shop support tickets |
| Notifications | Platform notification management |
| Profile | Admin profile settings |
| Settings | Commission %, auto-approve shops, email |

### 5.2 ✅ Strengths

#### Proper Admin Auth Guard
**File:** `backend-dashboad/src/loaders/routes.ts:82`
```typescript
app.use("/api/v1/admin", authenticate, requireRole("admin"), adminRouter);
```

All admin routes are protected by `authenticate` → `requireRole("admin")`.

#### Comprehensive Shop Management
The admin can: view all shops (with search/filter/pagination), approve/reject leads, manage invitations with email, update shop settings including loyalty config, and view usage vs plan limits.

#### Financial Controls
- Payout request/approval/rejection with atomic claim pattern
- Revenue breakdown across shops
- Commission settings (stored in `PlatformSettings`)

### 5.3 🟡 Issues

#### SA-01: No Admin RBAC — Single Admin Model
**Severity:** HIGH  
**Problem:** There's only one "admin" role. No concept of: super admin, support agent (read-only access), finance admin (payout-only access). If you add a second admin, they have FULL access including: approving payouts, suspending shops, changing commission rates.

**Solution:** Add admin sub-roles:
```typescript
type AdminRole = "super_admin" | "support" | "finance";
```
And enforce per-route: `requireAdminRole("super_admin", "finance")` for payout routes, etc.

#### SA-02: No Audit Log Viewer for Admin Actions
**Severity:** MEDIUM  
**File:** `backend-dashboad/src/admin/audit/audit.service.ts` exists but there's no way to VIEW audit logs from the admin panel. The `auth.audit.ts` logs role mismatches and access denials, but admin actions like "payout approved", "shop suspended", "commission changed" are not visible anywhere.

**Solution:** Add an Audit Log page in the shop-admin dashboard showing: timestamp, admin email, action, target resource, details.

#### SA-03: No Revenue Reconciliation Report
**Severity:** MEDIUM  
**Problem:** The finance page shows payouts and revenue, but there's no reconciliation view showing: total orders → total collected → platform commission → shop payouts = balance verification. For a money-handling platform, reconciliation is essential.

**Solution:** Add a monthly reconciliation report: 
```
Gross Revenue: Rs. 500,000
Platform Commission (5%): Rs. 25,000
Shop Payouts Processed: Rs. 420,000
Pending Payouts: Rs. 30,000
Expected Balance: Rs. 25,000
Actual Balance: Rs. 25,000 ✅
```

#### SA-04: Settings Only Two Options
**Severity:** LOW  
**File:** `backend-dashboad/src/admin/settings/settings.service.ts`  
Only `emailNotifications` and `autoApproveShops` are configurable. Missing:
- Commission rate (%)
- Default payout schedule
- Max shops per plan tier
- Maintenance mode toggle
- Feature flags

#### SA-05: No Admin Activity Dashboard / Alerts
**Severity:** MEDIUM  
**Problem:** The admin has no overview of: shops nearing quota limits, unusual order patterns, failed payments spike, shops with low ratings. Proactive monitoring is missing.

**Solution:** Add an alerts panel with configurable thresholds (e.g., "Alert when shop rating drops below 3.5", "Alert when daily orders drop 50% vs previous week").

---

## 6. Missing Features — What's Needed for Next Level

### 6.1 🔴 Must-Have (Critical for Operations)

| # | Feature | Role | Why |
|---|---------|------|-----|
| 1 | **Payment Refunds** | Admin/Shop | Currently `throw new AppError("Refunds not supported")`. Online payments MUST be refundable. |
| 2 | **Sound Alerts for New Orders** | Shop | Kitchen can't operate silently. Need audio + browser notifications. |
| 3 | **Admin RBAC (Sub-roles)** | Platform | Single-admin model is dangerous at scale. Need support/finance/super roles. |
| 4 | **Order Timer / SLA Tracking** | Shop/Platform | No visibility into order aging. Critical for delivery SLA compliance. |
| 5 | **Commission Calculation per Order** | Platform | `platformFee` is always 0. No actual revenue model. |
| 6 | **Push Notification for Shop Owners** | Shop | Customers get FCM push, but shop owners seem to rely only on Socket.io (tab must be open). |
| 7 | **WebSocket Polling Fallback** | Shop | Pakistan has unstable internet. Socket-only = orders lost. |
| 8 | **Order Receipt PDF** | Customer/Shop | WhatsApp receipt is basic. Need downloadable PDF receipt. |

### 6.2 🟡 Should-Have (Important for Growth)

| # | Feature | Role | Why |
|---|---------|------|-----|
| 9 | **Scheduled Orders / Pre-Orders** | Customer | `allowPreOrders` flag exists in settings but no UI for customer to schedule future orders. |
| 10 | **Order Re-order Button** | Customer | One-click to reorder previous order. Very high ROI feature. |
| 11 | **Shop Search / Filter on Home** | Customer | Cuisine filter exists but no sort by: rating, delivery time, minimum order, distance. |
| 12 | **Item Images in Order Detail** | Customer/Shop | Order detail shows item names but no images. Helps verify order. |
| 13 | **Inventory Low-Stock Auto-Hide Menu Items** | Shop | `strictInventory` flag proposed. When out of stock, auto-hide from menu. |
| 14 | **Multi-Language (Urdu)** | Customer | `next-intl` is installed but only English is used. Pakistan market needs Urdu. |
| 15 | **Customer Order History Analytics** | Customer | "You've ordered 12 times, saved Rs. 500 with loyalty points" — engagement driver. |
| 16 | **Shop Owner Mobile App (PWA)** | Shop | Dashboard is desktop-focused. Kitchen staff need tablet/mobile access. |
| 17 | **Admin Audit Log Viewer** | Platform | Audit events are logged but not viewable. |
| 18 | **Revenue Reconciliation Report** | Platform | Financial integrity verification. |
| 19 | **Customer Support Chat** | Customer/Platform | Support page exists but no real-time chat. |
| 20 | **Promo/Coupon System** | Platform/Shop | Deals exist but no generic coupon codes (e.g., "PIZZA20" for 20% off). |

### 6.3 🟢 Nice-to-Have (Polish & Growth)

| # | Feature | Role | Why |
|---|---------|------|-----|
| 21 | **Dark Mode Toggle Visible** | Customer | `next-themes` is configured but no visible toggle button on customer app. |
| 22 | **Order ETA with Live Tracking Map** | Customer | Show rider/delivery progress on map (requires delivery partner integration). |
| 23 | **Social Proof / Popular Items** | Customer | "🔥 Most ordered this week" badges on items. |
| 24 | **Review Photos** | Customer | Allow photo uploads in reviews. |
| 25 | **Shop Analytics — Peak Hours Heatmap** | Shop | "Busiest day: Friday 7-9 PM" helps with staffing. |
| 26 | **Email Order Confirmation** | Customer | `nodemailer` is configured but no order confirmation emails are sent. |
| 27 | **Rate Limit Dashboard** | Platform | View/adjust rate limits per endpoint. |
| 28 | **API Versioning Strategy** | Platform | Currently `/api/v1/`. Need deprecation plan for v2. |
| 29 | **E2E Tests (Playwright/Cypress)** | All | Only unit tests exist. No integration/e2e tests for critical flows. |
| 30 | **Performance Monitoring (APM)** | Platform | Sentry is configured but no performance tracing. |

---

## 7. Priority Roadmap — MVP → Next Level

### Phase 1: Critical Fixes (Week 1-2)
- [ ] **C-01:** Fix admin settings race condition (upsert pattern)
- [ ] **C-02:** Move quota check inside transaction
- [ ] **C-03:** Add atomic claim to `rejectPayout`
- [ ] **H-06:** Implement payment refunds (JazzCash/EasyPaisa API)
- [ ] **H-05:** Validate dealSnapshot with Zod schema
- [ ] **H-04:** Fix notification `toISOString()` null safety

### Phase 2: Kitchen Operations (Week 2-3)
- [ ] **SD-01:** Add sound alerts for new orders (Web Audio API)
- [ ] **SD-02:** Add WebSocket polling fallback (15s interval when disconnected)
- [ ] **SD-05:** Add order timer / SLA indicator
- [ ] **SD-03:** Add bulk order status update
- [ ] **SA-01:** Implement admin sub-roles (super_admin, support, finance)
- [ ] **M-01:** Implement commission calculation per order

### Phase 3: Customer Experience (Week 3-4)
- [ ] **CU-01:** Add checkout confirmation dialog
- [ ] **CU-02:** Add offline/network error handling
- [ ] **CU-05:** Show estimated total delivery time
- [ ] **CU-07:** Dynamic payment label (JazzCash/EasyPaisa)
- [ ] **#10:** Add re-order button on order detail
- [ ] **#26:** Send order confirmation emails
- [ ] **#21:** Add dark mode toggle to customer app
- [ ] **#14:** Add Urdu language support (next-intl messages)

### Phase 4: Platform Growth (Week 4-6)
- [ ] **SA-02:** Build audit log viewer page
- [ ] **SA-03:** Revenue reconciliation report
- [ ] **#20:** Promo/coupon code system
- [ ] **#9:** Scheduled pre-order UI
- [ ] **#29:** Add Playwright E2E tests for order flow
- [ ] **#22:** Live delivery tracking map (future)

---

## Summary Score

| Area | Score | Grade | Notes |
|------|-------|-------|-------|
| **Backend Security** | 9/10 | A | Excellent auth, CSRF, CORS, payment verification. Minor issues (admin cache race, hardcoded password). |
| **Backend Business Logic** | 8/10 | B+ | Price integrity, idempotent orders, state machine all excellent. Missing refunds, commission calc. |
| **Backend Testing** | 7/10 | B | 196 tests passing. Good coverage of payments, orders, inventory. Missing integration/e2e tests. |
| **Customer App UX** | 8.5/10 | A- | Outstanding cart UX, real-time tracking, accessibility. Missing offline handling, ETA, Urdu. |
| **Shop Dashboard UX** | 7.5/10 | B+ | Complete feature set, dual view orders. Critical: no sound alerts, no polling fallback. |
| **Shop Admin UX** | 7/10 | B | Functional admin panel. Missing RBAC, audit viewer, reconciliation. |
| **Overall MVP→Next Level** | **8/10** | **B+** | Solid foundation. 3-4 weeks of focused work to reach "next level". |

### Verdict
> **OrderSlice has a remarkably solid foundation for an MVP.** The backend architecture — especially around payments, order state management, and security — is production-grade. The customer app UX is outstanding with accessibility, dark mode, real-time tracking, and thoughtful edge-case handling (undo on remove, idempotent orders, payment MPIN overlay).
>
> **The 3 most impactful changes** to go from MVP to next level:
> 1. **Payment refunds** — you literally cannot operate a food delivery platform without refund capability
> 2. **Sound alerts + polling fallback** — shop owners WILL miss orders without audio notification
> 3. **Commission calculation** — the platform currently has zero revenue automation despite having payout infrastructure

---

*Report generated by ZCode AI Audit Agent on June 16, 2026*  
*Total files analyzed: 85+ across 4 applications*  
*Backend tests: 196/196 passing*
