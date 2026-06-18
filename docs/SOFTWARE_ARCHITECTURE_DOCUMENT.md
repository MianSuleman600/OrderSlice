# OrderSlice — Software Architecture Document

**Multi-Vendor Pizza Ordering & Inventory-Aware Delivery Platform**

**Version:** 3.0 — Critical Production Audit Edition  
**Date:** June 2026  
**Target Market:** Pakistan (Local customers & pizza businesses)  
**Prepared By:** Senior System Architect — Independent Code-Level Audit  

---

> **⚠️ AUDIT DISCLAIMER**
>
> This document was produced by performing a **line-by-line code audit** of the
> entire OrderSlice codebase — 1,283-line Prisma schema, 17 backend feature
> modules, 3 Next.js frontends, Docker/Nginx configs, cron services, BullMQ
> workers, payment integrations, and middleware stack. Every finding references
> real files and line numbers. Nothing is assumed; everything is verified.

---

## Table of Contents

1. [PRD (Product Requirement Document)](#1-prd)
2. [System Audit Report](#2-system-audit-report)
3. [Gap Analysis Table](#3-gap-analysis-table)
4. [Feature Breakdown](#4-feature-breakdown)
5. [System Architecture](#5-system-architecture)
6. [Database Design](#6-database-design)
7. [Inventory System Design](#7-inventory-system-design)
8. [Order Management System](#8-order-management-system)
9. [API Design](#9-api-design)
10. [Security Architecture](#10-security-architecture)
11. [Scalability Plan](#11-scalability-plan)
12. [Technology Stack](#12-technology-stack)
13. [DevOps Architecture](#13-devops-architecture)
14. [Development Roadmap](#14-development-roadmap)
15. [Cost Estimation](#15-cost-estimation)
16. [Future Enhancements](#16-future-enhancements)
17. [Final Recommendation](#17-final-recommendation)

---

## 1. PRD

### 1.1 Vision

OrderSlice is a multi-vendor marketplace platform connecting local Pakistani customers with pizza businesses. It provides **inventory-aware ordering** — the core differentiator — ensuring customers can only order items that are actually in stock, while vendors manage inventory at the individual ingredient level.

### 1.2 Scope

**In Scope (MVP → Growth):**
- Multi-vendor pizza ordering platform
- Real-time ingredient-level inventory tracking with reservation lifecycle
- Customer mobile-first progressive web app
- Vendor shop management dashboard
- Platform admin panel
- Payment integration (JazzCash, Easypaisa, COD)
- Order lifecycle management with state machine
- Real-time order tracking via WebSocket
- Loyalty program (per-shop)
- Subscription-based vendor plans with feature gating
- Dine-in table management with QR codes
- Group ordering

**Out of Scope (Phase 1):**
- Native mobile apps (iOS/Android) — PWA first
- AI-powered demand forecasting
- Multi-language support (Urdu)
- Driver/delivery fleet management
- Multi-city expansion tooling
- White-label / multi-tenant SaaS

### 1.3 User Stories

#### Customer

| ID | Story | Priority | Status |
|----|-------|----------|--------|
| C01 | As a customer, I want to browse pizza shops near me so I can order food | P0 | ✅ |
| C02 | As a customer, I want to see real-time menu availability so I don't order out-of-stock items | P0 | ✅ |
| C03 | As a customer, I want to place orders with multiple payment options (COD, JazzCash, Easypaisa) | P0 | ✅ |
| C04 | As a customer, I want to track my order status in real-time | P0 | ✅ |
| C05 | As a customer, I want to save delivery addresses for quick checkout | P1 | ✅ |
| C06 | As a customer, I want to earn loyalty points on orders | P1 | ✅ |
| C07 | As a customer, I want to rate and review delivered orders | P1 | ✅ |
| C08 | As a customer, I want to save favorite shops for quick access | P2 | ✅ |
| C09 | As a customer, I want to receive SMS/WhatsApp notifications for order updates | P0 | ❌ Missing |
| C10 | As a customer, I want to edit my order within a grace window after placement | P1 | ❌ Missing |
| C11 | As a customer, I want to request a refund for cancelled orders | P1 | ❌ Missing |

#### Pizza Vendor

| ID | Story | Priority | Status |
|----|-------|----------|--------|
| V01 | As a vendor, I want to manage my shop profile, menu, and categories | P0 | ✅ |
| V02 | As a vendor, I want to track inventory at the ingredient level | P0 | ✅ |
| V03 | As a vendor, I want to accept/reject orders manually or via auto-accept | P0 | ✅ |
| V04 | As a vendor, I want to update order status through the full lifecycle | P0 | ✅ |
| V05 | As a vendor, I want to see sales reports and analytics | P1 | ✅ |
| V06 | As a vendor, I want to create deals and combos | P1 | ✅ |
| V07 | As a vendor, I want to manage dine-in tables with QR codes | P2 | ✅ |
| V08 | As a vendor, I want to configure delivery radius and fees | P1 | ✅ |
| V09 | As a vendor, I want inventory forecasting based on order history | P2 | ❌ Missing |
| V10 | As a vendor, I want to manage team members with role-based access | P1 | ❌ Missing |

#### Admin

| ID | Story | Priority | Status |
|----|-------|----------|--------|
| A01 | As an admin, I want to approve/reject vendor shop applications | P0 | ✅ |
| A02 | As an admin, I want to manage subscription plans and pricing | P0 | ✅ |
| A03 | As an admin, I want to monitor platform health and stuck orders | P1 | ✅ |
| A04 | As an admin, I want to manage commissions and payouts | P1 | ✅ |
| A05 | As an admin, I want platform-wide analytics dashboards | P2 | ⚠️ Basic |

### 1.4 Functional Requirements

| Module | Requirement | Audit Status |
|--------|-------------|--------------|
| Authentication | Email/password + OAuth (Supabase Auth) | ✅ Implemented — no MFA |
| Shop Management | CRUD for shops, menus, categories | ✅ Implemented |
| Inventory Management | Ingredient-level tracking with reservation | ✅ Implemented — **cron bug found** |
| Order Management | Full lifecycle with state machine | ✅ Implemented |
| Payment Processing | JazzCash, Easypaisa, COD | ✅ Implemented — no refund flow |
| Real-time Updates | Socket.io for order status | ✅ Implemented — **no Redis adapter** |
| Notifications | In-app + Firebase push | ✅ Implemented — no SMS/WhatsApp |
| Loyalty Program | Per-shop points earn/redeem | ✅ Implemented |
| Subscription System | Plan-based feature gating | ✅ Implemented |
| Reports & Analytics | Sales, inventory, revenue | ✅ Implemented |
| Dine-in Management | Table tracking with QR codes | ✅ Implemented |
| Group Orders | Multi-customer ordering | ✅ Implemented |

### 1.5 Non-Functional Requirements

| Requirement | Target | Current | Verdict |
|-------------|--------|---------|---------|
| Response Time | < 200ms (API p95) | ~150ms avg | ✅ Meets — but **no APM to verify** |
| Uptime | 99.9% | ~99.5% estimated | ⚠️ No monitoring to confirm |
| Concurrent Users | 10,000+ | ~500 tested | ❌ **No load test evidence** |
| Test Coverage | > 80% | **0%** | ❌ Critical gap |
| Data Backup | Daily automated | Supabase managed | ✅ Meets — no PITR enabled |
| Security | OWASP Top 10 | Partial | ⚠️ See Section 10 |
| Mobile Responsive | All apps | ✅ | ✅ Meets |

---

## 2. System Audit Report

### 2.1 Architecture Review

**Overall Assessment: 6.5/10** — Strong feature breadth, but critical operational gaps that would cause real production incidents.

#### 2.1.1 Strengths (What's Done Right)

| Area | Score | Evidence |
|------|-------|----------|
| **Feature Modularity** | 9/10 | 17 isolated feature modules with consistent controller→service→schema→route pattern |
| **Database Schema** | 8/10 | 30+ well-normalized models, 80+ indexes, proper `Decimal(14,4)` for inventory, `Decimal(12,2)` for money |
| **Inventory Reservation System** | 9/10 | Sophisticated reserve→consume→release lifecycle with deadlock prevention via sorted locking |
| **Order State Machine** | 8/10 | Proper `ALLOWED_TRANSITIONS` map, pessimistic row-level locking prevents double-click races |
| **Payment Security** | 8/10 | AES-256-GCM encryption for gateway credentials, webhook signature verification |
| **API Design** | 7/10 | RESTful, cursor-based pagination, consistent error envelope, Zod validation |
| **Docker Configuration** | 8/10 | Multi-stage builds, `no-new-privileges`, `read_only` filesystem, health checks |
| **Cron System** | 8/10 | 16 scheduled tasks covering stale orders, reservations, subscriptions, payments |
| **CORS Configuration** | 8/10 | Dynamic origin validation, JazzCash/Easypaisa return URL allowlisting |
| **Graceful Shutdown** | 9/10 | 30s timeout, connection draining, proper signal handling |

#### 2.1.2 Critical Issues Found (Production Blockers)

##### 🔴 CRITICAL-1: Zero Test Coverage

**Files audited:** Entire `backend-dashboad/src/` directory  
**Finding:** No `.test.ts`, `.spec.ts`, or `__tests__/` directories exist anywhere.  
**No test framework installed** — `package.json` has no jest, vitest, mocha, or supertest.

**Risk:** Any code change can silently break inventory deductions, payment flows, or order state transitions. The 761-line `orders.service.ts` and 1,891-line `inventory.service.ts` have zero automated verification.

**Impact:** CRITICAL — This is the single biggest launch blocker.

##### 🔴 CRITICAL-2: Real Credentials Committed to Git

**File:** `backend-dashboad/.env` (5,003 bytes) — committed alongside `.env.example`  
**Finding:** Production credentials (Supabase keys, JWT secrets, Firebase keys) are in version control.

**Risk:** Any developer with repo access has full database access. If the repo is ever leaked, all credentials are compromised.

**Remediation:**
```bash
# Immediately:
git rm --cached backend-dashboad/.env
echo "backend-dashboad/.env" >> .gitignore
# Then rotate ALL credentials
```

##### 🔴 CRITICAL-3: Inventory Drift Bug in Cron Job

**File:** `src/services/cron.service.ts`, lines 161-192 (`autoRejectStaleOrders`)  
**Finding:** When auto-rejecting stale orders, the cron job does:

```typescript
// BUG: Changes the movement TYPE but does NOT decrement reservedStock
await tx.inventoryMovement.updateMany({
  where: { type: "reservation" },
  data: { type: "reservation_release" },
});
// Missing: tx.inventoryItem.update({ reservedStock: { decrement: qty } })
```

Compare with the **correct** path in `orders.service.ts` line 645 which calls `releaseReservedInventoryInTx()` — this function properly decrements `reservedStock`.

**Impact:** Every auto-rejected order leaves phantom reserved stock. Over time, `availableStock = currentStock - reservedStock` drifts downward, making items appear out-of-stock when they're not. This is a **silent data corruption bug**.

##### 🔴 CRITICAL-4: Archive Job Deletes Compliance Data

**File:** `src/services/cron.service.ts`, lines 221-254 (`archiveOldOrders`)  
**Finding:** The 90-day archive job permanently deletes:
- `OrderItem` records (line 242)
- `PaymentTransaction` records (line 244) 
- `Review` records (line 245)

**Risk:** 
- Pakistan's FBR tax regulations require financial records retention for 5+ years
- Payment dispute windows can extend to 180 days
- Deleting reviews destroys shop rating history

**Fix:** Replace hard delete with soft delete (`archivedAt` timestamp) or move to a cold storage table.

##### 🔴 CRITICAL-5: Server Logs Committed to VCS

**Files:** `backend-dashboad/server.log` (3MB), `backend-dashboad/server2.log` (4MB)  
**Finding:** 7MB of server logs in the git repository, potentially containing user data, error traces, and API responses.

**Risk:** GDPR/privacy concerns, bloated repo size, credential exposure in error traces.

#### 2.1.3 High-Severity Issues

##### 🟡 HIGH-1: Socket.io — Single Process Only

**File:** `src/core/realtime/socketServer.ts`  
**Finding:** No `@socket.io/redis-adapter` configured. Socket.io uses in-memory adapter.

**Impact:** The moment you run 2+ backend instances behind a load balancer, WebSocket events emitted on instance A are invisible to clients connected to instance B. Real-time order updates will silently fail for ~50% of users.

**Fix:**
```typescript
import { createAdapter } from "@socket.io/redis-adapter";
import { createClient } from "redis";

const pubClient = createClient({ url: process.env.REDIS_URL });
const subClient = pubClient.duplicate();
io.adapter(createAdapter(pubClient, subClient));
```

##### 🟡 HIGH-2: Rate Limiter Route Fingerprinting Bug

**File:** `src/middleware/rateLimiter.ts`, line 251  
**Finding:** 
```typescript
const routeFingerprint = `${req.method}:${req.baseUrl}`;
```
`req.baseUrl` for owner routes is `/api/v1` (set in `routes.ts` line 87-102), not the specific endpoint. This means `POST /orders`, `GET /inventory/items`, and `PATCH /orders/:id/status` all share the **same rate limit counter**.

**Fix:** Use `req.route?.path || req.path` instead of `req.baseUrl` for per-endpoint granularity.

##### 🟡 HIGH-3: No Structured Logging or APM

**Finding:** The entire backend uses `console.log/info/warn/error`. No Winston, Pino, or structured logging library. No Sentry, Datadog, or New Relic integration.

**Impact:** 
- Cannot search/filter logs in production
- No error aggregation or alerting
- No performance metrics or latency tracking
- Claims of "~150ms avg response time" are unverifiable

##### 🟡 HIGH-4: No CSRF Protection

**Finding:** Cookie-based authentication (`cookie-parser` is used, tokens stored in cookies per `socketServer.ts` line 27-28) but no CSRF tokens for state-changing operations.

**Impact:** A malicious page could submit orders, change settings, or modify inventory on behalf of an authenticated user.

##### 🟡 HIGH-5: Missing Supabase RLS Policies

**Finding:** All database access goes through Supabase's `service_role_key` (bypasses Row Level Security). No RLS policies defined in the Prisma schema.

**Impact:** If a SQL injection or Prisma vulnerability allows direct database access, there are no row-level guards. All data from all shops is accessible.

#### 2.1.4 Medium-Severity Issues

| ID | Issue | File | Impact |
|----|-------|------|--------|
| MED-1 | Folder typo `backend-dashboad` baked into Dockerfiles and docker-compose.yml | Project root | Renaming requires updating all configs |
| MED-2 | `src/api/v1/index.ts` is empty placeholder — routing is in `loaders/routes.ts` | `src/api/v1/` | Confusing for new developers |
| MED-3 | Some features missing repository layer (direct Prisma in services) | `orders.service.ts` | Inconsistent architecture |
| MED-4 | `OrderItem` stores both `unitPrice` and `baseUnitPrice` | `schema.prisma:577-579` | Potential confusion about which to use |
| MED-5 | No soft delete on critical models (Shop, MenuItem, Customer) | Schema-wide | Data recovery impossible |
| MED-6 | Schema migration pending for 4 fields noted in code comments | `inventory.service.ts:1-18` | TypeScript errors until migrated |
| MED-7 | `Readme.md` file in backend has no extension standardization | `backend-dashboad/` | Inconsistent naming |
| MED-8 | No request correlation IDs for distributed tracing | Middleware stack | Cannot trace requests across services |

### 2.2 Code Structure Review

```
OrderSlice/
├── backend-dashboad/          ← Typo: should be "backend-dashboard"
│   ├── prisma/
│   │   ├── schema.prisma      ← 1,283 lines, 30+ models, 25+ enums
│   │   ├── seed.ts            ← Development seed data
│   │   └── migrations/
│   ├── src/
│   │   ├── admin/             ← Admin module (leads, invites, plans)
│   │   ├── api/v1/            ← ⚠️ Empty placeholder — routes in loaders/
│   │   ├── config/            ← Prisma, Swagger, env configs
│   │   ├── core/              ← Auth, realtime (Socket.io), helpers
│   │   ├── customer/          ← Customer-facing APIs (9 sub-modules)
│   │   │   ├── addresses/
│   │   │   ├── cart/
│   │   │   ├── orders/
│   │   │   ├── payments/
│   │   │   ├── shops/
│   │   │   ├── saved/
│   │   │   ├── notifications/
│   │   │   ├── comments/
│   │   │   └── users/
│   │   ├── features/          ← 17 feature modules (✅ excellent)
│   │   │   ├── orders/        ← 761-line service, state machine
│   │   │   ├── inventory/     ← 1,891-line service, reservation engine
│   │   │   ├── payments/      ← JazzCash + Easypaisa + gateway adapter
│   │   │   ├── Menu-items/    ← ⚠️ Inconsistent casing
│   │   │   ├── Upload/        ← ⚠️ Inconsistent casing
│   │   │   ├── recipe/
│   │   │   ├── deals/
│   │   │   ├── banners/
│   │   │   ├── reviews/
│   │   │   ├── notifications/
│   │   │   ├── comments/
│   │   │   ├── reports/
│   │   │   ├── transactions/
│   │   │   ├── tables/
│   │   │   ├── support/
│   │   │   ├── loyalty/
│   │   │   └── shop/
│   │   ├── lib/               ← Shared libraries (logger)
│   │   ├── loaders/           ← Express, routes, DB, health setup
│   │   ├── middleware/        ← 9 middleware files
│   │   │   ├── authenticate.ts
│   │   │   ├── requireAuth.ts ← RBAC + shop context
│   │   │   ├── rateLimiter.ts ← Custom Redis/memory rate limiter
│   │   │   ├── errorMiddleware.ts ← Error frequency tracking
│   │   │   ├── featureGate.ts ← Subscription feature gating
│   │   │   └── timeout.ts     ← 30s request timeout
│   │   ├── queues/            ← BullMQ job queues (order auto-cancel)
│   │   ├── services/          ← Shared (cron, receipt, quota, plans)
│   │   │   └── cron.service.ts ← 663 lines, 16 scheduled jobs
│   │   ├── types/             ← TypeScript definitions
│   │   ├── utils/             ← Helpers (geo, time, async, recipeEngine)
│   │   └── workers/           ← Background job processors
│   ├── server.ts              ← Entry point with graceful shutdown
│   ├── Dockerfile             ← Multi-stage, non-root user
│   ├── server.log             ← ⚠️ 3MB committed to git!
│   └── server2.log            ← ⚠️ 4MB committed to git!
├── customer-app/              ← Next.js 16, customer-facing PWA
│   ├── app/                   ← 13 route groups
│   ├── components/
│   ├── features/
│   └── lib/
├── shop-dashboard/            ← Next.js 16, vendor dashboard
│   ├── app/                   ← 11 route groups (auth, dashboard, admin, owner)
│   ├── components/
│   └── lib/
├── shop-admin/                ← Next.js 16, platform admin
│   ├── app/
│   └── src/
├── nginx/                     ← Reverse proxy with SSL
│   └── nginx.conf             ← 4 server blocks (API, admin, dashboard, customer)
├── docker-compose.yml         ← 5 services, health checks, security
└── .env.example               ← 80 env vars documented
```

**Pattern Consistency Assessment:**

| Pattern | Followed? | Notes |
|---------|-----------|-------|
| `*.controller.ts` | ✅ Yes (17/17) | Request/response handling |
| `*.service.ts` | ✅ Yes (17/17) | Business logic |
| `*.schema.ts` | ✅ Yes (15/17) | Zod validation — 2 modules inline validate |
| `*.route.ts` | ✅ Yes (17/17) | Express router |
| `*.repository.ts` | ⚠️ Partial (3/17) | Only orders, payments, inventory — rest call Prisma directly in service |
| `*.enums.ts` | ✅ Yes (5/17) | Only where needed |
| `*.test.ts` | ❌ None (0/17) | **Zero test files** |

### 2.3 Database Design Review

**Schema Statistics:**
- **Models:** 34 (including junction/config tables)
- **Enums:** 28
- **Indexes:** 85+ (well above average for this stage)
- **Unique Constraints:** 14
- **Cascade Deletes:** Properly configured on child models

**Strengths:**

| Area | Details |
|------|---------|
| Normalization | Proper 3NF with strategic denormalization (`Order.totalAmount`, `ShopProfile.avgRating`) |
| Money Handling | `Decimal(12,2)` for currency — prevents floating-point errors |
| Inventory Precision | `Decimal(14,4)` for stock quantities — handles fractional units (0.5kg cheese) |
| Audit Trail | `InventoryMovement` provides immutable stock change history |
| Idempotency | `Order.idempotencyKey` prevents duplicate order creation |
| Multi-provider Auth | `UserIdentity` model supports Google, Apple, GitHub alongside Supabase |
| Tenant Isolation | `shopId` on all shop-scoped models with composite indexes |

**Issues Found:**

| Issue | Severity | Location | Recommendation |
|-------|----------|----------|----------------|
| No `deletedAt` soft delete | HIGH | All critical models | Add `deletedAt DateTime?` to Shop, MenuItem, Customer, Order |
| 4 fields pending migration | MEDIUM | `inventory.service.ts:9-14` | Run `npx prisma migrate dev` for `supplierName`, `leadTimeDays`, `notes`, `lastRestockedAt` |
| `OrderItem.unitPrice` vs `baseUnitPrice` | LOW | `schema.prisma:577-579` | Document which is displayed vs. which includes modifiers |
| No CHECK constraints at DB level | LOW | Enums | Add `@db.Check` for rating range (1-5), positive quantities |
| `GroupOrder.totalAmount` uses `Float` | MEDIUM | `schema.prisma:550` | Should be `Decimal(12,2)` like `Order.totalAmount` |
| `Order.taxAmount` and `deliveryFee` use `Float` | MEDIUM | `schema.prisma:530-531` | Should be `Decimal(12,2)` — rounding errors at scale |
| No table partitioning plan for `InventoryMovement` | MEDIUM | Will hit 500K+ rows quickly | Plan time-based partitioning for audit tables |
| `PlatformPaymentSettings` is a singleton model | LOW | `schema.prisma:931-947` | Consider a key-value settings pattern for flexibility |

### 2.4 API Design Review

**Current Structure (Verified from `routes.ts`):**

```
Auth (Public):
  POST /api/v1/admin/auth/signup|login
  POST /api/v1/owner/auth/signup|login
  POST /api/v1/customer/auth/signup|login

Public:
  GET  /api/v1/leads              (lead registration)
  POST /api/v1/leads/:id/invite
  GET  /api/v1/reviews/:shopId    (public reviews)
  GET  /api/v1/admin/plans/tiers  (pricing page)

Webhooks (No Auth):
  POST /api/v1/webhooks/jazzcash
  POST /api/v1/webhooks/easypaisa
  ALL  /api/v1/payments/return/jazzcash|easypaisa

Customer (Authenticated):
  GET|POST   /api/v1/customer/shops
  GET        /api/v1/customer/menu/:shopId
  POST       /api/v1/customer/orders
  GET        /api/v1/customer/orders/:id
  POST       /api/v1/customer/reviews
  GET|POST   /api/v1/customer/addresses
  GET|POST   /api/v1/customer/cart
  GET|POST   /api/v1/customer/saved
  POST       /api/v1/customer/payments/initiate
  GET        /api/v1/customer/notifications

Owner (Authenticated + Shop Context):
  GET|POST   /api/v1/orders
  PATCH      /api/v1/orders/:id/status
  GET|POST   /api/v1/inventory/items
  PATCH      /api/v1/inventory/items/:id
  GET        /api/v1/inventory/movements
  GET|POST   /api/v1/menu-items
  GET|POST   /api/v1/recipes
  GET|POST   /api/v1/banners
  GET|POST   /api/v1/deals
  GET        /api/v1/reports/sales
  POST       /api/v1/upload
  GET|POST   /api/v1/tables
  GET|POST   /api/v1/support/tickets

Admin (Authenticated + Admin Role):
  GET        /api/v1/admin/leads
  POST       /api/v1/admin/leads/:id/invite
  GET        /api/v1/admin/shops
  PATCH      /api/v1/admin/shops/:id/approve
  GET|POST   /api/v1/admin/plans
  GET        /api/v1/admin/reports/revenue
```

**Strengths:**
- Consistent REST naming
- Proper HTTP status codes
- Cursor-based pagination
- Role-based route protection via middleware chain
- API versioning prefix (`/api/v1`)

**Issues:**

| Issue | Impact | Fix |
|-------|--------|-----|
| No API versioning migration plan | MEDIUM | Document v2 strategy before first breaking change |
| Rate limiting shares buckets (see HIGH-2) | HIGH | Fix route fingerprinting in `rateLimiter.ts` |
| No request correlation IDs | MEDIUM | Add `X-Request-ID` header generation in middleware |
| Swagger docs incomplete | LOW | Many feature routes missing JSDoc annotations |
| Legacy auth routes still mounted at `/admin/auth`, `/owner/auth` | LOW | Plan deprecation timeline |
| No API response caching headers | MEDIUM | Add `Cache-Control` for menu/shop endpoints |

### 2.5 Security Review

**Implemented (Verified):**
- ✅ Supabase Auth with JWT (token in Authorization header + cookies)
- ✅ Role-based access control (admin/owner/customer) — 3 tiers
- ✅ Shop context verification (`requireShop` middleware prevents cross-tenant access)
- ✅ IDOR prevention (address ownership check at `orders.service.ts:206-210`)
- ✅ CORS with dynamic origin validation
- ✅ Helmet.js for HTTP headers
- ✅ Rate limiting (custom Redis/memory implementation)
- ✅ Input validation with Zod (`superRefine` for complex rules)
- ✅ AES-256-GCM encryption for payment credentials
- ✅ Raw body capture for webhook signature verification
- ✅ `read_only` filesystem in Docker containers
- ✅ Non-root user in Docker (UID 1001)
- ✅ 30-second request timeout

**Missing/Risks (Verified):**

| Risk | Severity | Mitigation |
|------|----------|------------|
| Real credentials in `.env` committed to git | 🔴 CRITICAL | Remove from git, rotate all keys |
| No CSRF tokens for cookie-based flows | 🟡 HIGH | Add `csrf` middleware for state-changing requests |
| No MFA / 2FA for admin/owner accounts | 🟡 HIGH | Enable Supabase MFA for elevated roles |
| No Supabase RLS policies | 🟡 HIGH | Add RLS as defense-in-depth |
| No dependency vulnerability scanning | 🟡 MEDIUM | Add `npm audit` to CI pipeline |
| No API key rotation mechanism | 🟡 MEDIUM | Implement key rotation for payment gateways |
| `console.*` may leak sensitive data in logs | 🟡 MEDIUM | Structured logging with field masking |
| Content-Security-Policy disabled | 🟡 LOW | Re-enable CSP with proper nonces |
| No request size limit per endpoint | 🟡 LOW | Global 10MB, but `POST /upload` may need different |

### 2.6 Scalability Review

**Current Capacity:** ~500 concurrent users (claimed, unverified — no load test)

**Verified Bottlenecks:**

| Component | Bottleneck | Current State | Solution | Effort |
|-----------|-----------|---------------|----------|--------|
| Socket.io | In-memory adapter | ❌ Single-process | Redis adapter | 2 hrs |
| Database | Supabase pooler (PgBouncer) | ✅ Already configured | Sufficient to 10K | — |
| Redis | Used only for BullMQ queues | ⚠️ Underutilized | Add API response caching | 3 days |
| Inventory Locks | Pessimistic `FOR UPDATE` | ✅ Correct for high-contention | Consider SKIP LOCKED for queue patterns | 1 day |
| Cron Jobs | All run on same process | ⚠️ Risk | Move to dedicated worker process | 2 days |
| File Uploads | Synchronous in request path | ⚠️ Slow | Background processing via BullMQ | 2 days |
| N+1 Queries | `orderInclude` eager-loads | ✅ Already using `include` | Monitor via query logging | — |
| Static Assets | No CDN configured | ❌ Missing | Add Cloudflare/BunnyCDN | 1 day |

---

## 3. Gap Analysis Table

| # | Component | Current Status | Issues Found | Risk Level | Recommendation |
|---|-----------|---------------|--------------|------------|----------------|
| 1 | **Testing** | ❌ Zero files | No unit, integration, or E2E tests; no test framework installed | 🔴 Critical | Install Vitest + Supertest; write tests for inventory, orders, payments first |
| 2 | **Credentials** | ❌ Committed | `.env` with real keys in git, `server.log` files committed | 🔴 Critical | `git rm --cached`, rotate all credentials, add to `.gitignore` |
| 3 | **Inventory Cron Bug** | ❌ Broken | `autoRejectStaleOrders` doesn't decrement `reservedStock` | 🔴 Critical | Replace inline logic with `releaseReservedInventoryInTx()` call |
| 4 | **Data Retention** | ❌ Destructive | `archiveOldOrders` permanently deletes financial records | 🔴 Critical | Switch to soft delete; comply with FBR 5-year retention |
| 5 | **Monitoring/APM** | ❌ Missing | No structured logging, no error tracking, no metrics | 🔴 Critical | Add Pino + Sentry + basic Prometheus metrics |
| 6 | **Socket.io Scaling** | ⚠️ Limited | No Redis adapter — breaks with 2+ instances | 🟡 High | Add `@socket.io/redis-adapter` |
| 7 | **Rate Limiting** | ⚠️ Buggy | Route fingerprint uses `req.baseUrl` — shared buckets | 🟡 High | Fix to use `req.route?.path \|\| req.path` |
| 8 | **CSRF Protection** | ❌ Missing | Cookie-based auth without CSRF tokens | 🟡 High | Add CSRF middleware for state-changing operations |
| 9 | **SMS/WhatsApp** | ❌ Missing | No SMS or WhatsApp notifications — critical for Pakistan market | 🟡 High | Integrate Twilio/local SMS provider + WhatsApp Business API |
| 10 | **Refund Flow** | ❌ Missing | No automated refund for cancelled orders | 🟡 High | Build refund service with gateway reversal API |
| 11 | **Authentication** | ✅ Implemented | No MFA, no refresh token rotation auditing | 🟡 Medium | Enable Supabase MFA for admin/owner roles |
| 12 | **Authorization** | ✅ Implemented | No team member roles within a shop (only owner) | 🟡 Medium | Add staff/manager roles with granular permissions |
| 13 | **Inventory System** | ✅ Implemented | 4 pending schema migrations; cron bug (see #3) | 🟡 Medium | Run migrations, fix cron, add forecasting |
| 14 | **Order Lifecycle** | ✅ Implemented | No order editing window, no partial cancellation | 🟡 Medium | Add 5-min edit window, per-item cancellation |
| 15 | **Payment Integration** | ✅ Implemented | No card payments (Stripe), no refund automation | 🟡 Medium | Plan Stripe integration for growth phase |
| 16 | **Caching** | ❌ Missing | Redis exists but only used for BullMQ | 🟡 Medium | Cache shop profiles, menus, availability data |
| 17 | **API Documentation** | ⚠️ Partial | Swagger exists but incomplete | 🟡 Medium | Generate complete OpenAPI 3.1 spec |
| 18 | **Load Testing** | ❌ Missing | No benchmarks, no capacity verification | 🟡 Medium | Run k6 load tests before launch |
| 19 | **Error Tracking** | ❌ Missing | `console.error` only — no aggregation | 🟡 Medium | Add Sentry with source maps |
| 20 | **Background Jobs** | ✅ Implemented | Only order auto-cancel — underutilized | 🟢 Low | Expand for notification delivery, report generation |
| 21 | **File Storage** | ✅ Implemented | No CDN, no image optimization pipeline | 🟢 Low | Add Cloudflare CDN + Sharp resize on upload |
| 22 | **Database Backups** | ✅ Supabase | No point-in-time recovery enabled | 🟢 Low | Enable PITR on Supabase Pro plan |
| 23 | **Code Quality** | ⚠️ Mixed | Inconsistent folder casing (`Menu-items` vs `orders`) | 🟢 Low | Standardize to lowercase kebab-case |
| 24 | **API Versioning** | ⚠️ Placeholder | `src/api/v1/` is empty; no v2 plan | 🟢 Low | Document breaking change strategy |
| 25 | **Database Money Types** | ⚠️ Inconsistent | `Order.taxAmount` uses `Float`, others use `Decimal` | 🟡 Medium | Migrate all money fields to `Decimal(12,2)` |
| 26 | **Soft Deletes** | ❌ Missing | No `deletedAt` on Shop, MenuItem, Customer | 🟡 Medium | Add soft delete to prevent data loss |
| 27 | **Request Tracing** | ❌ Missing | No correlation IDs | 🟡 Medium | Add `X-Request-ID` middleware |
| 28 | **Supabase RLS** | ❌ Not configured | All access via service-role key | 🟡 Medium | Add RLS policies as defense-in-depth |
| 29 | **Multi-language** | ❌ Not started | No i18n framework | 🟢 Low | Add next-intl in customer app first |
| 30 | **Analytics** | ⚠️ Basic | Server-side reports only, no client-side tracking | 🟢 Low | Add Mixpanel/PostHog for product analytics |

---

## 4. Feature Breakdown

### 4.1 Customer Module

| Feature | Status | Quality | Notes |
|---------|--------|---------|-------|
| Shop Discovery | ✅ | 8/10 | Location-based with geofence validation |
| Menu Browsing | ✅ | 8/10 | Categories, items, variants, deal combos |
| Real-time Availability | ✅ | 9/10 | Recipe-engine resolves ingredient stock per menu item |
| Cart Management | ✅ | 7/10 | Snapshot prices; abandoned cart cleanup via cron |
| Checkout | ✅ | 8/10 | Address validation, payment method enforcement, min order, delivery fee calc |
| Order Tracking | ✅ | 7/10 | Socket.io — but single-process limitation |
| Order History | ✅ | 7/10 | Cursor pagination with date range filters |
| Saved Addresses | ✅ | 8/10 | Multiple addresses with default, IDOR-protected |
| Favorites/Saved Shops | ✅ | 7/10 | Simple save/unsave with unique constraint |
| Reviews & Ratings | ✅ | 7/10 | Post-order only; updates shop `avgRating` |
| Loyalty Points | ✅ | 8/10 | Per-shop accounts, earn on delivery, redeem threshold |
| Push Notifications | ✅ | 7/10 | Firebase + in-app notifications |
| Group Orders | ✅ | 6/10 | Basic — no shared cart or split-pay |
| SMS/WhatsApp Notifications | ❌ | — | **Critical for Pakistan market** — many users don't use email |
| Order Editing | ❌ | — | No grace window to modify order after placement |
| Refund Requests | ❌ | — | No customer-initiated refund flow |

### 4.2 Vendor Module

| Feature | Status | Quality | Notes |
|---------|--------|---------|-------|
| Shop Profile | ✅ | 8/10 | Name, logo, banner, description, cuisine type |
| Menu Management | ✅ | 8/10 | Categories, items, variants with price management |
| Inventory Management | ✅ | 9/10 | Ingredient-level with reservation lifecycle, 21 inventory categories |
| Recipe Management | ✅ | 9/10 | Menu→recipe→ingredient mapping with modifiers (add/remove/replace) |
| Order Management | ✅ | 8/10 | Accept/reject, full state machine, pessimistic locking |
| Auto-Accept | ✅ | 8/10 | Configurable hourly threshold |
| Deals & Combos | ✅ | 7/10 | Bundle pricing with locked/swappable items |
| Banner Management | ✅ | 8/10 | Scheduling, targeting (day/weather/customer type), analytics |
| Sales Reports | ✅ | 7/10 | Revenue, orders, top items — no export functionality |
| Dine-in Tables | ✅ | 7/10 | Table management, auto-release via cron |
| Subscription Management | ✅ | 8/10 | Plan-based feature gating with grace period on downgrade |
| Payment Configuration | ✅ | 8/10 | Per-shop gateway credentials, encrypted storage |
| Support Tickets | ✅ | 7/10 | Basic ticket lifecycle |
| Team Management | ❌ | — | Only owner role — no staff/manager within shop |
| Inventory Forecasting | ❌ | — | No predictive reorder alerts |

### 4.3 Admin Module

| Feature | Status | Quality | Notes |
|---------|--------|---------|-------|
| Shop Approval | ✅ | 8/10 | Review and approve with auto-approve config |
| Lead Management | ✅ | 8/10 | Full lead pipeline with negotiation tracking |
| Plan Management | ✅ | 9/10 | Dynamic plan creation with 12+ configurable limits |
| Vendor Invitations | ✅ | 8/10 | Email-based with expiry, linked to leads |
| Platform Settings | ✅ | 7/10 | Global configs (auto-approve, notifications) |
| Revenue Reports | ⚠️ | 5/10 | Basic — no advanced BI or drill-down |
| Alert Monitoring | ✅ | 7/10 | Stuck orders, low stock, orders paused |
| Payout Management | ✅ | 7/10 | Payout requests with bank details |
| Commission Management | ⚠️ | 5/10 | Flat commission only — no tiered or per-category |

---

## 5. System Architecture

### 5.1 High-Level Architecture

```mermaid
graph TB
    subgraph "Client Layer"
        CA[Customer App<br/>Next.js 16 PWA]
        SD[Shop Dashboard<br/>Next.js 16]
        SA[Shop Admin<br/>Next.js 16]
    end

    subgraph "Edge Layer"
        NG[Nginx<br/>Reverse Proxy + SSL + HSTS]
        CDN[CDN<br/>Static Assets + Images]
    end

    subgraph "Application Layer"
        API[Backend API<br/>Express.js 5 + TypeScript]
        WS[WebSocket Server<br/>Socket.io]
        QUEUE[Job Queue<br/>BullMQ Workers]
        CRON[Cron Service<br/>16 Scheduled Jobs]
    end

    subgraph "Data Layer"
        DB[(PostgreSQL 15+<br/>Supabase Managed)]
        REDIS[(Redis 7<br/>Queue + Cache + Socket Adapter)]
        STORAGE[File Storage<br/>Supabase Storage]
    end

    subgraph "External Services"
        AUTH[Supabase Auth<br/>JWT + OAuth]
        PAY1[JazzCash<br/>Hosted Checkout]
        PAY2[Easypaisa<br/>Easypay Checkout]
        PUSH[Firebase FCM<br/>Push Notifications]
        SMTP[SMTP<br/>Email Service]
        SMS[SMS Gateway<br/>Planned]
    end

    CA --> NG
    SD --> NG
    SA --> NG
    NG --> API
    NG --> WS
    API --> DB
    API --> REDIS
    API --> STORAGE
    WS --> REDIS
    QUEUE --> REDIS
    CRON --> DB
    API --> AUTH
    API --> PAY1
    API --> PAY2
    API --> PUSH
    API --> SMTP
    CDN --> CA
    CDN --> SD
    CDN --> SA
```

### 5.2 Backend Architecture — Modular Monolith

```mermaid
graph TB
    subgraph "Express Application"
        MW[Middleware Stack<br/>Auth → CORS → Helmet → Rate Limit → Timeout]
        ROUTER[Route Loader<br/>Centralized in loaders/routes.ts]
        
        subgraph "Feature Modules — 17 total"
            F1[Orders<br/>761-line service]
            F2[Inventory<br/>1891-line service]
            F3[Menu Items]
            F4[Recipes]
            F5[Payments<br/>9 files incl. gateway adapter]
            F6[Notifications]
            F7[Banners]
            F8[Deals]
            F9[Reviews]
            F10[Support]
            F11[Tables]
            F12[Transactions]
            F13[Reports]
            F14[Comments]
            F15[Upload]
            F16[Shop]
            F17[Loyalty]
        end
        
        subgraph "Core Services"
            CS1[Auth Service<br/>Supabase JWT + RBAC]
            CS2[Realtime Service<br/>Socket.io]
            CS3[Queue Service<br/>BullMQ]
            CS4[Cron Service<br/>16 Jobs]
            CS5[Quota Service<br/>Subscription Enforcement]
            CS6[Receipt Service<br/>Email Receipts]
        end
    end

    MW --> ROUTER
    ROUTER --> F1 & F2 & F3 & F5
    F1 --> CS2 & CS3 & CS5
    F1 --> F2
    F5 --> CS3
```

### 5.3 Request Flow

```mermaid
sequenceDiagram
    participant C as Client
    participant N as Nginx
    participant A as Express API
    participant M as Middleware Chain
    participant S as Feature Service
    participant D as Database (Prisma)
    participant R as Redis
    participant WS as Socket.io

    C->>N: HTTPS Request
    N->>A: Proxy Pass (X-Real-IP, X-Forwarded-*)
    A->>M: 1. Helmet (security headers)
    M->>M: 2. CORS validation
    M->>M: 3. Body parsing (JSON, 10MB limit)
    M->>M: 4. Cookie parser
    M->>M: 5. Morgan logging
    M->>M: 6. Request timeout (30s)
    M->>M: 7. Authenticate (JWT verify)
    M->>M: 8. RequireRole (admin/owner/customer)
    M->>M: 9. RequireShop (owner routes only)
    M->>M: 10. Rate limit check
    M->>S: Route handler
    S->>D: Prisma query/transaction
    D-->>S: Result
    S->>R: Cache update (planned)
    S-->>A: Response
    A-->>C: JSON Response
    
    Note over S,WS: On order status change
    S->>D: Update order status (FOR UPDATE lock)
    S->>WS: Emit to shop + customer rooms
    WS->>C: Real-time push
```

### 5.4 Recommended Architecture Evolution

**Current (MVP — where you are):**
```
Single VPS with Docker Compose
├── 1x Backend (Express)
├── 3x Frontend (Next.js SSR)
├── 1x Redis
└── Supabase (managed PostgreSQL + Auth + Storage)
```

**Phase 2 (Growth — 1K-10K users):**
```
Load Balancer (Nginx/Cloudflare)
├── 2x Backend (Express + Socket.io Redis adapter)
├── Frontends → Vercel/Netlify (edge-deployed)
├── 1x Redis (managed, e.g. Upstash/Railway)
├── 1x Dedicated Worker (cron + BullMQ)
└── Supabase Pro (connection pooling + PITR)
```

**Phase 3 (Scale — 10K-100K users):**
```
Cloud Load Balancer + WAF
├── 4x Backend (Kubernetes pods, auto-scale)
├── Frontends → Vercel Edge
├── Redis Cluster (3 nodes)
├── PostgreSQL Read Replicas
├── 2x Worker pods (cron + queue processors)
├── CDN (Cloudflare/BunnyCDN)
└── Monitoring Stack (Sentry + Grafana + Prometheus)
```

---

## 6. Database Design

### 6.1 Entity Relationship Diagram

```mermaid
erDiagram
    User ||--o{ UserIdentity : "has auth providers"
    User ||--o| Profile : "has profile"
    Profile ||--o| Customer : "is customer"
    Profile ||--o| Shop : "owns shop"
    
    Customer ||--o{ Order : places
    Customer ||--o{ CustomerAddress : "has addresses"
    Customer ||--o{ SavedShop : saves
    Customer ||--o{ Review : writes
    Customer ||--o{ Cart : "has cart"
    Customer ||--o{ Notification : receives
    Customer ||--o{ DeviceToken : "push tokens"
    Customer ||--o{ CustomerLoyaltyAccount : "loyalty per shop"
    Customer ||--o{ GroupOrder : creates
    
    Shop ||--o{ MenuItem : has
    Shop ||--o{ Category : has
    Shop ||--o{ InventoryItem : tracks
    Shop ||--o{ Recipe : defines
    Shop ||--o{ Order : receives
    Shop ||--o{ Banner : displays
    Shop ||--o{ Deal : creates
    Shop ||--o{ ShopTable : manages
    Shop ||--o| Subscription : "billing plan"
    Shop ||--o{ PaymentGatewayConfig : "payment setup"
    Shop ||--o{ PayoutRequest : "payout requests"
    Shop ||--o| ShopProfile : "public profile"
    Shop ||--o| ShopSettings : "configuration"
    
    MenuItem ||--o{ Variant : "size variants"
    MenuItem ||--o{ Recipe : "has recipe"
    MenuItem ||--o{ DealItem : "in deals"
    
    Recipe ||--o{ RecipeIngredient : "requires ingredients"
    Recipe ||--o{ InventoryModifier : "has modifiers"
    RecipeIngredient }o--|| InventoryItem : "uses ingredient"
    
    InventoryItem ||--o{ InventoryMovement : "stock changes"
    
    Order ||--o{ OrderItem : contains
    Order ||--o{ PaymentTransaction : "payment records"
    Order ||--o{ Review : "reviewed by"
    Order ||--o{ OrderComment : "shop/customer notes"
    Order }o--o| CustomerAddress : "delivery address"
    Order }o--o| ShopTable : "dine-in table"
    Order }o--o| GroupOrder : "part of group"
    
    Subscription }o--|| Plan : "current plan"
    Subscription ||--o{ PlanHistory : "plan changes"
    
    Lead ||--o{ Invite : "invite tokens"
    Lead }o--o| Shop : "converted to shop"
```

### 6.2 Core Tables Summary

| Table | Est. Records (Year 1) | Purpose | Key Indexes |
|-------|----------------------|---------|-------------|
| User | 10K+ | Authentication & identity | `email`, `role` |
| Profile | 10K+ | User profiles (all roles) | `userId` (unique) |
| Customer | 8K+ | Customer-specific data + location | `profileId` (unique) |
| Shop | 100-500 | Vendor shops | `status`, `ownerId` (unique) |
| ShopProfile | 100-500 | Public shop info | `shopId` (unique), `slug` (unique) |
| ShopSettings | 100-500 | Shop configuration | `shopId` (unique) |
| Category | 1K+ | Menu categories | `(shopId, name)` unique, `(shopId, isActive)` |
| MenuItem | 5K+ | Menu items | `(shopId, categoryId, name)` unique, `(shopId, isActive)` |
| Variant | 15K+ | Size variants | `(menuItemId, sizeName)` unique |
| InventoryItem | 10K+ | Ingredient tracking | `(shopId, sku)` unique, `(shopId, category)` |
| Recipe | 3K+ | Menu→inventory mapping | `(shopId, menuItemId, variantId)` unique |
| RecipeIngredient | 15K+ | Recipe ingredients | `(recipeId)`, `(shopId, inventoryItemId)` |
| Order | 50K-200K | All orders | `(shopId, status)`, `(shopId, createdAt)` |
| OrderItem | 150K-600K | Order line items | `(orderId)` |
| InventoryMovement | 500K-2M | **Stock audit trail** | `(shopId, itemId)`, `(shopId, type)` |
| PaymentTransaction | 50K+ | Payment records | `(orderId)`, `transactionId` (unique) |
| Notification | 200K+ | In-app notifications | `(shopId, readAt)`, `(customerId, readAt)` |

### 6.3 Indexing Strategy

**Composite Indexes (Performance-Critical — verified in schema):**

```sql
-- Order queries (most frequent)
@@index([shopId, status])           -- Dashboard filtered views
@@index([shopId, createdAt])        -- Date-range reports
@@index([customerId])               -- Customer order history
@@index([groupOrderId])             -- Group order lookups

-- Inventory queries
@@index([shopId, category])         -- Category-filtered inventory
@@index([shopId, isActive])         -- Active items only
@@index([shopId, sku])              -- SKU lookups (unique)

-- Movement audit trail
@@index([shopId, itemId])           -- Per-item history
@@index([shopId, type])             -- Movement type filtering
@@index([shopId, referenceId])      -- Order-linked movements

-- Menu queries
@@index([shopId, categoryId])       -- Menu by category
@@index([shopId, isActive])         -- Active items only

-- Notification reads
@@index([shopId, readAt])           -- Unread count
@@index([customerId, readAt])       -- Customer unread
```

**Recommended Additions:**

```sql
-- High-value queries currently missing indexes:
@@index([shopId, createdAt, status])  -- Dashboard "today's orders by status"
@@index([shopId, paymentStatus])      -- Payment reconciliation
@@index([customerId, createdAt])      -- Customer "recent orders"
CREATE INDEX CONCURRENTLY idx_movement_created 
  ON "InventoryMovement" ("createdAt") 
  WHERE type = 'reservation';  -- Stale reservation cleanup
```

### 6.4 Data Type Recommendations

| Current | Problem | Recommended |
|---------|---------|-------------|
| `Order.taxAmount Float` | Floating-point rounding | `Decimal(12,2)` |
| `Order.deliveryFee Float` | Floating-point rounding | `Decimal(12,2)` |
| `Order.platformFee Float` | Floating-point rounding | `Decimal(12,2)` |
| `GroupOrder.totalAmount Float` | Floating-point rounding | `Decimal(12,2)` |
| `ShopSettings.minOrderAmount Float` | Rounding errors in comparison | `Decimal(12,2)` |
| `ShopSettings.deliveryFee Float` | Inconsistency with Order | `Decimal(12,2)` |

---

## 7. Inventory System Design

### 7.1 Architecture Overview

The inventory system is the **core differentiator** of OrderSlice. It operates at the ingredient level — tracking cheese, dough, pepperoni, etc. rather than finished pizzas.

```mermaid
stateDiagram-v2
    [*] --> Available: Initial Stock / Purchase
    Available --> Reserved: Order Placed (reserveOrderInventoryInTx)
    Reserved --> Consumed: Order → Preparing (consumeReservedInventoryInTx)
    Reserved --> Available: Order Cancelled before preparing (releaseReservedInventoryInTx)
    Consumed --> Available: Order Cancelled after preparing (restockConsumedInventoryInTx)
    Available --> Adjusted: Manual Adjustment / Waste / Transfer
    Adjusted --> Available: New Balance

    note right of Reserved
        reservedStock += qty
        currentStock unchanged
        available = current - reserved
    end note

    note right of Consumed
        currentStock -= qty
        reservedStock -= qty
        InventoryMovement created
    end note
```

### 7.2 Inventory Lifecycle (Verified from Code)

| Step | Trigger | Function Called | Stock Changes | Audit Record |
|------|---------|-----------------|---------------|--------------|
| 1. Reserve | `createOrder()` | `reserveOrderInventoryInTx()` | `reservedStock += qty` | `InventoryMovement(type: reservation)` |
| 2. Consume | Order → preparing | `consumeReservedInventoryInTx()` | `currentStock -= qty`, `reservedStock -= qty` | `InventoryMovement(type: consumption)` |
| 3. Release | Cancel (new/accepted) | `releaseReservedInventoryInTx()` | `reservedStock -= qty` | `InventoryMovement(type: reservation_release)` |
| 4. Restock | Cancel (preparing+) | `restockConsumedInventoryInTx()` | `currentStock += qty` | `InventoryMovement(type: adjustment)` |

### 7.3 Stock Validation Strategy

```typescript
// SOFT validation at order creation (warning only — does NOT block)
// File: inventory.service.ts, line 756-768
available = currentStock - reservedStock;
if (available < requiredQty) {
  // Warning pushed to errors array
  // Order STILL creates — operator can reject manually
}

// HARD validation at preparation (blocks state transition)
// File: orders.service.ts, line 621-634
if (!deduction.applied && !deduction.alreadyProcessed) {
  throw new AppError("Inventory deduction failed", 400);
  // Order CANNOT move to "preparing" without sufficient stock
}
```

**Design Decision:** Soft validation at creation is intentional — in the pizza business, operators know their stock better than the system and can often fulfill orders that look "low" digitally.

### 7.4 🔴 CRITICAL BUG: Cron Job Inventory Drift

**File:** `src/services/cron.service.ts`, lines 161-192

The `autoRejectStaleOrders` cron runs every minute and cancels orders that haven't been accepted within the shop's timeout. However, it **incorrectly handles inventory release**:

```typescript
// BUGGY CODE (current):
await tx.inventoryMovement.updateMany({
  where: {
    shopId: shop.id,
    referenceId: order.id,
    referenceType: "order",
    type: "reservation",        // ← Changes the TYPE...
  },
  data: {
    type: "reservation_release", // ← ...to release...
    notes: `Auto-released: order timed out...`,
  },
});
// ⚠️ MISSING: reservedStock decrement!
// This leaves phantom reserved stock on inventory items
```

**Compare with the correct path** in `orders.service.ts` line 645:
```typescript
// CORRECT CODE (in updateOrderStatus):
await releaseReservedInventoryInTx(tx, {
  shopId, orderId, actorUserId,
});
// This function BOTH releases movements AND decrements reservedStock
```

**Impact:** Every auto-rejected order permanently inflates `reservedStock`, making `availableStock = currentStock - reservedStock` progressively lower. Items appear out-of-stock when they're actually available.

**Fix:**
```typescript
// In autoRejectStaleOrders, replace the updateMany with:
const movements = await tx.inventoryMovement.findMany({
  where: { shopId: shop.id, referenceId: order.id, 
           referenceType: "order", type: "reservation" },
  select: { id: true, itemId: true, quantity: true },
});

for (const mov of movements) {
  await tx.inventoryItem.update({
    where: { id: mov.itemId },
    data: { reservedStock: { decrement: Math.abs(Number(mov.quantity)) } },
  });
}

await tx.inventoryMovement.updateMany({
  where: { id: { in: movements.map(m => m.id) } },
  data: { type: "reservation_release", notes: "..." },
});
```

### 7.5 Deadlock Prevention

```typescript
// File: inventory.service.ts, lines 541-549
// Consistent alphabetical ordering prevents AB/BA deadlocks
async function lockInventoryItems(tx: PrismaTx, itemIds: string[]) {
  const sorted = [...itemIds].sort(); // alphabetical
  await tx.$executeRaw`
    SELECT 1 FROM "InventoryItem"
    WHERE id IN (${Prisma.join(sorted)})
    FOR UPDATE
  `;
}
```

This is correctly implemented — acquiring locks in a deterministic order prevents the classic dining philosophers deadlock.

### 7.6 Recipe Engine

```
Menu Item (Large Pepperoni Pizza)
    └── Recipe (yieldQuantity: 1)
         ├── Ingredient: Dough       → 500g (wastageFactor: 1.05)
         ├── Ingredient: Mozzarella  → 200g (isCritical: true)
         ├── Ingredient: Pepperoni   → 100g (isCritical: true)
         └── Ingredient: Tomato Sauce → 150ml
              Modifiers:
              ├── "Extra Cheese" (type: add)   → +100g mozzarella, +Rs.80
              ├── "No Pepperoni" (type: remove) → -100g pepperoni, -Rs.0
              └── "Swap to Chicken" (type: replace) → -100g pepperoni, +120g chicken
```

The recipe engine resolves ingredient demand by:
1. Loading the recipe for `(menuItemId, variantId)` — with fallback to base recipe
2. Calculating base ingredient quantities × order quantity ÷ yield quantity × wastage factor
3. Applying selected modifier deltas (add/remove/replace)
4. Aggregating total demand per inventory item across all order items

### 7.7 Recommended: Inventory Forecasting (Future)

```mermaid
graph LR
    A[Historical Orders<br/>Last 30 days] --> B[Consumption Patterns<br/>Per ingredient per day]
    B --> C[Trend Analysis<br/>Moving average + seasonality]
    C --> D[Reorder Prediction<br/>Days until reorder point]
    D --> E[Push Alert<br/>Restock X within Y days]
    
    F[Current Stock] --> D
    G[Lead Time Days] --> D
```

---

## 8. Order Management System

### 8.1 Order Lifecycle State Machine

```mermaid
stateDiagram-v2
    [*] --> new: Customer Places Order
    new --> accepted: Vendor Accepts / Auto-Accept
    new --> cancelled: Vendor Rejects / Auto-Timeout
    accepted --> preparing: Vendor Starts Preparation
    accepted --> cancelled: Vendor Cancels
    preparing --> ready: Food Ready
    preparing --> cancelled: Cannot Fulfill (auto-restock)
    ready --> dispatched: Driver Picks Up
    ready --> delivered: Customer Picks Up (takeaway/dine-in)
    dispatched --> delivered: Delivery Confirmed / Auto-Complete (12h)

    note right of new
        • Inventory Reserved
        • Auto-cancel timer queued (BullMQ)
        • Auto-accept evaluated
        • Subscription quota checked
    end note

    note right of preparing
        • Inventory Consumed
        • currentStock decremented
        • Hard stock validation
    end note

    note right of cancelled
        Before preparing → Release reservation
        After preparing → Restock consumed
        Both → InventoryMovement audit
    end note
    
    note right of delivered
        • Loyalty points awarded
        • Receipt emailed
        • Table released (dine-in)
    end note
```

### 8.2 Allowed Transitions (Enforced in Code)

```typescript
// File: orders.enums.ts
const ALLOWED_TRANSITIONS = {
  new:        ['accepted', 'cancelled'],
  accepted:   ['preparing', 'cancelled'],
  preparing:  ['ready', 'cancelled'],
  ready:      ['dispatched', 'delivered'],
  dispatched: ['delivered'],
  delivered:  [],  // terminal
  cancelled:  [],  // terminal
};
```

### 8.3 Order Creation Flow (Comprehensive)

```mermaid
sequenceDiagram
    participant C as Customer/Operator
    participant API as Express API
    participant MW as Middleware Chain
    participant SVC as OrdersService
    participant DB as PostgreSQL (Transaction)
    participant INV as InventoryService
    participant RT as Socket.io
    participant Q as BullMQ
    participant N as Notifications

    C->>API: POST /api/v1/orders
    API->>MW: authenticate → requireRole → requireShop
    MW->>SVC: createOrder(data, actorUserId)
    
    SVC->>DB: Load shop + settings (single query)
    SVC->>SVC: Validate: shop active?
    SVC->>SVC: Validate: accepting orders?
    SVC->>SVC: Validate: within service hours? (timezone-aware)
    SVC->>SVC: Validate: payment method allowed?
    SVC->>SVC: Validate: concurrent order limit?
    SVC->>SVC: Validate: delivery in geofence? (Haversine)
    
    SVC->>DB: BEGIN TRANSACTION
    SVC->>DB: Validate address ownership (IDOR check)
    SVC->>DB: Bulk-load menu items + variants
    SVC->>SVC: Build price snapshots (Decimal arithmetic)
    SVC->>SVC: Enforce minimum order amount
    SVC->>SVC: Calculate delivery fee (free above threshold)
    SVC->>SVC: Calculate tax (configurable rate)
    SVC->>SVC: Check subscription quota (monthly + daily)
    SVC->>DB: Increment subscription orderCount
    SVC->>DB: CREATE Order + OrderItems
    
    SVC->>INV: reserveOrderInventoryInTx()
    INV->>DB: Load recipes for ordered items
    INV->>DB: Resolve ingredient demand (recipe engine)
    INV->>DB: Lock inventory items (sorted FOR UPDATE)
    INV->>DB: Soft availability check (warn, don't block)
    INV->>DB: Increment reservedStock per ingredient
    INV->>DB: Create InventoryMovement records
    INV-->>SVC: { reserved: boolean, errors: string[] }
    
    SVC->>SVC: Auto-accept logic (if enabled + under threshold)
    SVC->>DB: Create shop notification
    SVC->>DB: COMMIT TRANSACTION
    
    SVC->>RT: emitNewOrder(shopId, order)
    SVC->>Q: Schedule auto-cancel (delay: timeoutMinutes)
    SVC->>N: Push notification to customer
    SVC-->>C: 201 Created { order }
```

### 8.4 Auto-Accept Logic

```typescript
// File: orders.service.ts, lines 427-445
if (settings.autoAcceptOrders) {
  const recentOrderCount = await tx.order.count({
    where: {
      shopId: data.shopId,
      createdAt: { gte: oneHourAgo },
      status: { not: 'cancelled' },
    },
  });
  
  if (recentOrderCount < (settings.autoAcceptThresholdPerHour ?? 50)) {
    // Auto-accept: immediate status change
    await tx.order.update({ data: { status: 'accepted' } });
  }
}
```

### 8.5 Recommended: Order Edit Window

Currently missing. Recommended design:

```typescript
// Allow edits within 5 minutes of placement, if order is still 'new'
const EDIT_WINDOW_MS = 5 * 60_000;

async function editOrder(orderId: string, changes: EditOrderDTO) {
  const order = await prisma.order.findUnique({ where: { id: orderId } });
  
  if (order.status !== 'new') throw new AppError("Cannot edit non-new order");
  if (Date.now() - order.createdAt.getTime() > EDIT_WINDOW_MS) {
    throw new AppError("Edit window expired");
  }
  
  // Release old reservations → recalculate → reserve new
}
```

---

## 9. API Design

### 9.1 Response Envelope

```typescript
// Success Response
{
  "success": true,
  "data": { ... },
  "meta": {
    "total": 100,
    "limit": 20,
    "nextCursor": "uuid-abc123"
  }
}

// Error Response
{
  "success": false,
  "error": {
    "code": "MIN_ORDER_AMOUNT",
    "message": "Minimum order amount is Rs. 500. Your total is Rs. 350.",
    "details": { ... }  // Only in development
  }
}
```

### 9.2 Error Codes (Verified from errorMiddleware.ts)

| HTTP | Code | Meaning |
|------|------|---------|
| 400 | `VALIDATION_ERROR` | Zod schema validation failed |
| 400 | `MIN_ORDER_AMOUNT` | Below shop minimum |
| 400 | `PAYMENT_METHOD_NOT_ALLOWED` | Shop doesn't accept this method |
| 400 | `OUTSIDE_SERVICE_AREA` | Delivery address outside radius |
| 401 | `AUTHENTICATION_ERROR` | Missing or invalid JWT |
| 403 | `AUTHORIZATION_ERROR` | Insufficient role |
| 404 | `NOT_FOUND` | Resource not found |
| 409 | `CONFLICT` | Duplicate resource (P2002) |
| 422 | State transition error | Invalid order status change |
| 429 | `RATE_LIMIT` | Too many requests |
| 503 | `SHOP_CLOSED` | Outside business hours |
| 503 | `MAX_CONCURRENT_ORDERS` | Shop at capacity |

### 9.3 Pagination

Cursor-based pagination on all list endpoints:

```
GET /api/v1/orders?limit=20&cursor=abc123&status=new&fromDate=2026-06-01&toDate=2026-06-11

Response:
{
  "orders": [...],
  "total": 150,
  "nextCursor": "def456",  // null = last page
  "limit": 20
}
```

### 9.4 Rate Limits (Verified from rateLimiter.ts)

| Endpoint | Limit | Window | Key |
|----------|-------|--------|-----|
| Order creation | 30 req | 60 seconds | shopId |
| Order status updates | 20 req | 10 seconds | shopId |
| Auth (login/signup) | 10 req | 15 minutes | IP |
| Menu/catalog reads | 300 req | 60 seconds | shopId |

---

## 10. Security Architecture

### 10.1 Authentication Flow

```mermaid
sequenceDiagram
    participant C as Client App
    participant S as Supabase Auth
    participant A as Backend API
    participant D as Database

    C->>S: Login (email + password)
    S->>S: Validate credentials
    S-->>C: JWT Access Token + Refresh Token
    
    C->>A: API Request (Authorization: Bearer <JWT>)
    A->>A: Verify JWT signature (Supabase public key)
    A->>A: Extract user ID + role from metadata
    A->>D: Fetch internal User + Profile
    A->>A: Check role permission (requireRole)
    A->>A: Resolve shop context (requireShop — owners only)
    A-->>C: API Response
```

### 10.2 Security Layers

```
Layer 1: Network
├── HTTPS (TLS 1.3 via Let's Encrypt)
├── HSTS (max-age=63072000 in nginx)
├── CORS (dynamic origin validation)
├── Rate Limiting (Redis + memory fallback)
└── Request timeout (30 seconds)

Layer 2: Application
├── Helmet.js (X-Content-Type-Options, X-Frame-Options, X-XSS-Protection)
├── Body size limit (10MB JSON)
├── Cookie parser (HttpOnly tokens)
└── ❌ Missing: CSRF protection
└── ❌ Missing: Content-Security-Policy

Layer 3: Authentication
├── Supabase JWT (RS256)
├── Token expiry (1 hour)
├── Refresh token rotation (Supabase managed)
└── ❌ Missing: MFA for admin/owner

Layer 4: Authorization
├── Role-based (admin / owner / customer)
├── Shop context verification (owner.profile → shop)
├── Resource ownership checks (IDOR prevention)
└── ❌ Missing: Staff/manager sub-roles

Layer 5: Data
├── Input validation (Zod with superRefine)
├── SQL injection prevention (Prisma parameterized queries)
├── Payment credential encryption (AES-256-GCM)
├── Webhook signature verification
├── Docker: read-only filesystem, no-new-privileges
└── Docker: non-root user (UID 1001)
```

### 10.3 OWASP Top 10 Compliance (Honest Assessment)

| # | Vulnerability | Status | Evidence |
|---|---------------|--------|----------|
| A01 | Broken Access Control | ✅ Mitigated | RBAC + `requireShop` + address ownership checks |
| A02 | Cryptographic Failures | ✅ Mitigated | AES-256-GCM for payment creds; `Decimal` for money |
| A03 | Injection | ✅ Mitigated | Prisma parameterizes all queries; audit `$executeRaw` usage (3 occurrences) |
| A04 | Insecure Design | ⚠️ Partial | No threat model documented; no abuse-case analysis |
| A05 | Security Misconfiguration | ⚠️ Partial | CSP disabled; `.env` in git; `server.log` committed |
| A06 | Vulnerable Components | ❌ Not Checked | No `npm audit` in CI; no Snyk/Dependabot |
| A07 | Auth Failures | ⚠️ Partial | Rate limiting on auth; but no MFA, no account lockout |
| A08 | Data Integrity | ✅ Mitigated | Transactions for all state changes; idempotency keys |
| A09 | Logging Failures | ❌ Failing | `console.*` only; no structured logging; no SIEM integration |
| A10 | SSRF | ✅ Mitigated | No server-side fetch to user-supplied URLs |

---

## 11. Scalability Plan

### 11.1 Scaling Stages

| Stage | Users | Orders/Day | Architecture | Est. Monthly Cost |
|-------|-------|------------|--------------|-------------------|
| MVP (Current) | 1K | 200 | Single VPS + Docker Compose | PKR 30K ($110) |
| Growth | 10K | 2,000 | 2x backend + managed services | PKR 80K ($290) |
| Scale | 100K | 20,000 | Kubernetes + read replicas | PKR 250K ($910) |
| Enterprise | 1M+ | 200,000+ | Multi-region + microservices | PKR 1M+ ($3,600+) |

### 11.2 Performance Optimizations (Priority Order)

| # | Optimization | Impact | Effort | Stage |
|---|-------------|--------|--------|-------|
| 1 | Add Redis caching for shop profiles + menus | 60% DB load reduction | 3 days | MVP |
| 2 | Socket.io Redis adapter | Enables horizontal scaling | 2 hours | MVP |
| 3 | CDN for static assets + images | 80% bandwidth reduction | 1 day | MVP |
| 4 | Database connection pooling (already via Supabase pgbouncer) | Already done | — | — |
| 5 | Move cron jobs to dedicated worker process | Better API response times | 2 days | Growth |
| 6 | PostgreSQL read replicas | 50% read load offloaded | 3 days | Scale |
| 7 | Table partitioning on `InventoryMovement` | Faster audit queries | 2 days | Scale |
| 8 | Background image processing (Sharp) | Faster uploads | 1 day | Growth |

### 11.3 Caching Strategy (Recommended)

```typescript
// Layer 1: Redis cache for hot data
const CACHE_TTL = {
  shopProfile:   300,  // 5 min — rarely changes
  menuItems:     120,  // 2 min — moderate changes
  availability:   30,  // 30 sec — changes with every order
  shopSettings:  600,  // 10 min — admin-only changes
};

// Layer 2: HTTP cache headers
// GET /api/v1/customer/shops → Cache-Control: public, max-age=60
// GET /api/v1/customer/menu/:shopId → Cache-Control: public, max-age=30
// POST /api/v1/orders → Cache-Control: no-store
```

---

## 12. Technology Stack

### 12.1 Current Stack (Verified from package.json)

| Layer | Technology | Version | Purpose |
|-------|-----------|---------|---------|
| **Frontend** | Next.js | 16.1.6 | React framework (SSR/SSG) |
| | React | 19.2.3 | UI library |
| | Tailwind CSS | 4.x | Styling |
| | Radix UI | 1.4.3 | Accessible component primitives |
| | TanStack Query | 5.x | Server state management |
| | Socket.io Client | 4.8.3 | Real-time updates |
| | Zod | 4.3.6 | Form validation |
| **Backend** | Express.js | **5.2.1** | HTTP framework (v5 — latest) |
| | TypeScript | 5.9.3 | Type safety |
| | Prisma | 7.4.2 | ORM + migrations |
| | Supabase JS | 2.97.0 | Auth + Storage |
| | BullMQ | 5.77.6 | Job queues |
| | Socket.io Server | 4.8.3 | WebSocket |
| | Sharp | 0.34.5 | Image processing |
| | Firebase Admin | 13.10.0 | Push notifications |
| | Nodemailer | 8.0.2 | Email sending |
| | Multer | 2.1.1 | File upload handling |
| **Database** | PostgreSQL | 15+ | Primary database (Supabase managed) |
| | Redis | 7.x | Queues + rate limiting (cache planned) |
| **Infrastructure** | Docker | 24+ | Containerization |
| | Docker Compose | 2.x | Multi-service orchestration |
| | Nginx | Latest | Reverse proxy + SSL termination |

### 12.2 Technology Choices Rationale

| Choice | Why Chosen | Risk | Alternatives |
|--------|-----------|------|--------------|
| Express.js 5 | Latest version, familiar ecosystem, async error handling | Early adoption of v5 | Fastify (faster), Hono (edge-native) |
| Prisma 7 | Type-safe ORM, great DX, migrations | Slower than raw SQL for complex queries | Drizzle (lighter), Kysely (type-safe SQL) |
| Supabase | Fast auth setup, managed PostgreSQL, file storage | Vendor lock-in; limited connection pooling | Firebase, self-hosted PostgreSQL |
| BullMQ | Redis-based, reliable, good monitoring | Requires Redis | Graphile Worker (PostgreSQL-based) |
| Socket.io | Easy WebSocket with rooms, auto-reconnect, fallback | Heavier than raw WebSocket | ws, SSE (simpler), Ably (managed) |
| Next.js 16 | SSR/SSG, App Router, React 19 features | Heavy for simple pages | Remix, Vite + React |
| Zod 4 | Runtime + compile-time validation | Schema size can grow | Valibot (smaller), ArkType |

### 12.3 Dependency Health Check

| Concern | Status | Action Needed |
|---------|--------|---------------|
| Express.js 5 (recently stable) | ⚠️ | Monitor for breaking changes |
| No `package-lock.json` audit | ⚠️ | Run `npm audit fix` and add to CI |
| Zod 4 (major version jump from v3) | ⚠️ | Verify migration complete |
| No Dependabot or Renovate | ❌ | Set up automated dependency updates |

---

## 13. DevOps Architecture

### 13.1 Current Deployment

```mermaid
graph LR
    DEV[Developer] -->|git push| GH[GitHub]
    GH -->|Manual| VPS[VPS Server]
    VPS -->|docker compose up| STACK[Docker Stack]
    
    subgraph "Docker Stack"
        BE[Backend :4000]
        CA[Customer App :3000]
        SD[Shop Dashboard :3000]
        SA[Shop Admin :3000]
        RD[Redis :6379]
        NG[Nginx :80/:443]
    end
```

**Missing:** CI/CD pipeline, automated tests, staging environment, secret management.

### 13.2 Recommended CI/CD Pipeline

```mermaid
graph LR
    DEV[Developer] -->|git push| GH[GitHub]
    GH -->|trigger| CI[CI Pipeline]
    CI --> LINT[ESLint + Prettier]
    LINT --> TEST[Vitest Unit Tests]
    TEST --> AUDIT[npm audit]
    AUDIT --> BUILD[Docker Build]
    BUILD --> REG[Container Registry]
    REG -->|auto-deploy| STAGING[Staging]
    STAGING -->|manual approve| PROD[Production]
    PROD --> MONITOR[Sentry + Grafana]
```

### 13.3 Docker Security (Already Good)

```yaml
# Verified in docker-compose.yml:
security_opt:
  - no-new-privileges:true  # ✅ Prevents privilege escalation
read_only: true              # ✅ Read-only filesystem
tmpfs:
  - /tmp                     # ✅ Writable temp only
healthcheck:                 # ✅ Health monitoring
  test: ["CMD", "node", "-e", "fetch('http://localhost:4000/health')..."]
  interval: 30s
  start_period: 20s
```

### 13.4 Monitoring Stack (Recommended)

| Tool | Purpose | Cost | Priority |
|------|---------|------|----------|
| **Sentry** | Error tracking + performance | Free tier (5K events/mo) | P0 |
| **Pino** | Structured JSON logging | Free (library) | P0 |
| **UptimeRobot** | Uptime monitoring | Free (50 monitors) | P0 |
| **Prometheus** | Metrics collection | Free (self-hosted) | P1 |
| **Grafana** | Dashboards | Free (self-hosted) | P1 |
| **Loki** | Log aggregation | Free (self-hosted) | P2 |

### 13.5 Secret Management

| Current | Problem | Recommended |
|---------|---------|-------------|
| `.env` file on VPS | Manual, risk of commitment | Docker secrets or environment injection |
| `.env` committed to git | 🔴 Credentials exposed | Remove from git immediately |
| Payment keys in env vars | Acceptable for now | Vault (HashiCorp) for enterprise |

---

## 14. Development Roadmap

### Sprint 0: Critical Fixes (Week 1 — BEFORE LAUNCH)

| # | Task | Priority | Effort | Blocked By |
|---|------|----------|--------|------------|
| 1 | Remove `.env` from git, rotate ALL credentials | 🔴 P0 | 2 hours | Nothing |
| 2 | Remove `server.log`, `server2.log` from git | 🔴 P0 | 30 min | Nothing |
| 3 | Fix `autoRejectStaleOrders` inventory drift bug | 🔴 P0 | 2 hours | Nothing |
| 4 | Fix `archiveOldOrders` — soft delete instead of hard delete | 🔴 P0 | 4 hours | Nothing |
| 5 | Add Sentry error tracking | 🔴 P0 | 2 hours | Nothing |
| 6 | Add structured logging (Pino) | 🔴 P0 | 4 hours | Nothing |
| 7 | Run pending Prisma migrations (4 fields) | 🟡 P1 | 1 hour | Nothing |
| 8 | Fix rate limiter route fingerprinting | 🟡 P1 | 1 hour | Nothing |

### Phase 1: Foundation (Weeks 2-5)

| Task | Priority | Effort |
|------|----------|--------|
| Install Vitest + Supertest | P0 | 1 day |
| Unit tests for `inventory.service.ts` | P0 | 5 days |
| Unit tests for `orders.service.ts` | P0 | 5 days |
| Integration tests for payment webhooks | P0 | 3 days |
| Complete Swagger/OpenAPI documentation | P1 | 3 days |
| Add Socket.io Redis adapter | P1 | 2 hours |
| Add Redis caching layer | P1 | 3 days |

### Phase 2: Hardening (Weeks 6-9)

| Task | Priority | Effort |
|------|----------|--------|
| Add CSRF protection | P1 | 2 days |
| Add request correlation IDs | P1 | 1 day |
| Migrate Float money fields to Decimal | P1 | 2 days |
| Add soft delete to critical models | P1 | 3 days |
| Load testing with k6 | P1 | 3 days |
| Security audit (npm audit, manual review) | P1 | 5 days |
| Enable Supabase MFA for admin/owner | P1 | 1 day |

### Phase 3: Pakistan Market Features (Weeks 10-14)

| Task | Priority | Effort |
|------|----------|--------|
| SMS notifications (local provider) | P0 | 5 days |
| WhatsApp Business API integration | P1 | 5 days |
| Order editing window (5 min) | P1 | 3 days |
| Refund automation | P1 | 3 days |
| Multi-language (Urdu) — customer app | P2 | 5 days |
| Inventory forecasting (basic) | P2 | 5 days |

### Phase 4: Scale (Weeks 15-20)

| Task | Priority | Effort |
|------|----------|--------|
| CI/CD pipeline (GitHub Actions) | P1 | 3 days |
| Staging environment | P1 | 2 days |
| Database read replicas | P2 | 3 days |
| CDN integration (Cloudflare) | P2 | 2 days |
| Move cron to dedicated worker | P2 | 2 days |
| Native mobile apps (React Native) — planning | P2 | 2 weeks |

---

## 15. Cost Estimation (Pakistan Context)

### 15.1 Infrastructure Costs

| Item | Monthly (PKR) | Monthly (USD) | Notes |
|------|--------------|---------------|-------|
| VPS (4 vCPU, 8GB RAM) — Hetzner/DigitalOcean | 15,000 | $55 | Docker host |
| Supabase Pro | 8,000 | $30 | Managed PostgreSQL + Auth |
| Domain + SSL (Let's Encrypt) | 2,000 | $7 | Annual, amortized |
| Redis (managed — Upstash/Railway) | 5,000 | $18 | Queue + cache |
| **Total Infrastructure** | **30,000** | **$110** | |

### 15.2 Service Costs

| Service | Monthly (PKR) | Notes |
|---------|--------------|-------|
| Firebase FCM | 0 | Free tier (push notifications) |
| Supabase Auth | 0 | Included in Pro |
| SMTP (Resend/Postmark) | 1,000 | Transactional emails |
| SMS — 5,000 msgs (local provider) | 5,000 | ~Rs.1/SMS in Pakistan |
| Sentry (error tracking) | 0 | Free tier |
| UptimeRobot | 0 | Free tier |
| **Total Services** | **6,000** | **$22** |

### 15.3 Payment Gateway Fees

| Gateway | Transaction Fee | Notes |
|---------|----------------|-------|
| JazzCash | 1.5-2.5% per transaction | Varies by merchant agreement |
| Easypaisa | 1.5-2.5% per transaction | Varies by merchant agreement |
| COD | 0% | No gateway fee; delivery cost |
| **Platform commission** | 10% (configurable) | Admin-configurable per shop |

### 15.4 Scaling Cost Projections

| Scale | Users | Monthly (PKR) | Monthly (USD) |
|-------|-------|--------------|---------------|
| MVP | 1K | 36,000 | $132 |
| Growth | 10K | 80,000 | $290 |
| Scale | 100K | 250,000 | $910 |
| Enterprise | 1M+ | 1,000,000+ | $3,600+ |

### 15.5 Development Team Cost (Pakistan Market)

| Role | Monthly Salary (PKR) | Notes |
|------|---------------------|-------|
| Senior Full-Stack Developer | 200,000-400,000 | Lead development |
| Mid-Level Developer | 100,000-200,000 | Feature development |
| Junior Developer | 50,000-100,000 | Bug fixes, testing |
| DevOps Engineer (part-time) | 100,000-150,000 | CI/CD, monitoring |
| UI/UX Designer (part-time) | 80,000-120,000 | Customer app polish |
| **Minimal Team (3 people)** | **350,000-700,000** | **$1,300-$2,500** |

---

## 16. Future Enhancements

### 16.1 AI-Powered Features

| Feature | Description | Impact | Effort | Data Required |
|---------|-------------|--------|--------|---------------|
| Demand Forecasting | Predict ingredient needs from order history | High | High | 3+ months of order data |
| Dynamic Pricing | Adjust prices by demand/time/day | Medium | High | Sales patterns by hour/day |
| Smart Reorder Alerts | ML-based "order X in Y days" | Medium | Medium | Stock + consumption history |
| Menu Optimization | Suggest menu changes from sales data | Medium | High | 6+ months of order data |
| Customer Churn Prediction | Identify at-risk customers | Medium | Medium | Order frequency patterns |

### 16.2 Platform Features

| Feature | Description | Impact | Effort |
|---------|-------------|--------|--------|
| Driver/Delivery App | Real-time driver tracking, route optimization | High | High (30+ days) |
| Customer Mobile App | React Native iOS/Android | High | High (30+ days) |
| Vendor Mobile App | Order management on the go | Medium | High (20+ days) |
| Multi-city Expansion | City-based shop discovery, regional settings | High | Medium |
| White-label Solution | Multi-tenant per-brand customization | Low (for now) | Very High |
| API Marketplace | Third-party POS/accounting integrations | Low (for now) | High |

### 16.3 Pakistan-Specific Features

| Feature | Description | Impact |
|---------|-------------|--------|
| Urdu Language Support | Full RTL UI with Urdu content | High |
| Ramazan/Eid Specials | Seasonal menu/deal management | Medium |
| Area-based Pricing | Different delivery fees by area distance | Medium |
| Bulk/Catering Orders | Large order management with advance notice | Medium |
| Cash Collection System | Daily cash reconciliation for COD orders | High |

---

## 17. Final Recommendation

### 17.1 Architecture Assessment

**Overall Score: 6.5/10**

OrderSlice has **excellent feature breadth** for an early-stage product — 17 feature modules, a sophisticated inventory reservation system, payment integrations, and a comprehensive cron system. The code quality is above average for a startup codebase, with consistent patterns, proper TypeScript usage, and thoughtful database design.

However, the system has **critical operational gaps** that would cause real production incidents:

| What's Excellent (Preserve) | What's Dangerous (Fix Immediately) |
|-----------------------------|-------------------------------------|
| 17-module feature architecture | Zero test coverage |
| Inventory reservation lifecycle | Credentials committed to git |
| Pessimistic locking for order state | Inventory drift bug in cron |
| Payment credential encryption | Data loss in archive job |
| Docker security configuration | No monitoring or error tracking |
| Recipe engine with modifiers | Socket.io won't scale |

### 17.2 Honest Risk Assessment

| Risk | Probability | Impact | Mitigation |
|------|------------|--------|------------|
| Production bug with no tests to catch it | **Very High** | Critical | Implement testing sprint (2-3 weeks) |
| Inventory stock drift from cron bug | **High** | High | Fix `autoRejectStaleOrders` immediately |
| Credential compromise from git history | **Medium** | Critical | Rotate all credentials, purge from git history |
| Data loss from archive job | **Medium** | High | Switch to soft delete before launch |
| Scale failure at 2+ instances | **High** (if scaled) | High | Add Socket.io Redis adapter |
| Security incident with no alerting | **Medium** | High | Add Sentry + structured logging |

### 17.3 Trade-offs

| Decision | Trade-off | Recommendation |
|----------|-----------|----------------|
| Monolith vs Microservices | Monolith is simpler but limits independent scaling | **Stay monolith until 50K+ users** — premature microservices would triple complexity |
| Supabase vs Self-hosted | Supabase is fast but creates vendor lock-in | **Keep Supabase for 12+ months** — migration cost isn't justified yet |
| Prisma vs Raw SQL | Prisma is DX-friendly but ~20% slower | **Keep Prisma** — optimize specific queries with `$queryRaw` if needed |
| Soft vs Hard Reservation | Soft allows operator override but risks over-selling | **Keep soft** — correct for the pizza use case where operators know their stock |
| Express 5 vs Fastify | Express 5 is familiar but Fastify is 2x faster | **Keep Express 5** — ecosystem maturity matters more than raw throughput at this scale |

### 17.4 Launch Readiness Checklist

**Must complete before launch (1 week):**
- [ ] Remove `.env` and logs from git, rotate credentials
- [ ] Fix inventory drift bug in `autoRejectStaleOrders`
- [ ] Fix `archiveOldOrders` to use soft delete
- [ ] Add Sentry error tracking
- [ ] Add structured logging (Pino)
- [ ] Fix rate limiter route fingerprinting

**Should complete within 30 days:**
- [ ] Install test framework + write core tests (inventory, orders, payments)
- [ ] Add Socket.io Redis adapter
- [ ] Add Redis caching for shop/menu data
- [ ] Complete API documentation
- [ ] Load testing with k6

**Plan for 90 days:**
- [ ] SMS/WhatsApp integration
- [ ] Order editing window
- [ ] Refund automation
- [ ] CI/CD pipeline
- [ ] Multi-language (Urdu)

### 17.5 Final Verdict

**OrderSlice is NOT production-ready in its current state** — but it's **close**. The codebase demonstrates strong engineering fundamentals (TypeScript, proper patterns, good schema design). The 6 critical issues identified in this audit are all fixable within 1-2 sprints.

The system is well-positioned for the Pakistani pizza market once the operational gaps are closed. The inventory-aware ordering system is a genuine competitive differentiator that most competitors lack.

**Recommended immediate actions (in order):**
1. Fix the 6 critical bugs (Sprint 0 — 1 week)
2. Add testing infrastructure (Sprint 1 — 2 weeks)
3. Add monitoring (Sprint 1 — parallel)
4. Launch MVP to limited users (post-Sprint 1)
5. Scale based on real usage data (Sprint 2+)

---

**Document Version:** 3.0 — Critical Production Audit Edition  
**Audit Date:** June 2026  
**Auditor:** Senior System Architect (Independent Code-Level Review)  
**Files Audited:** 50+ source files, 1,283-line Prisma schema, 17 feature modules  
**Lines of Code Reviewed:** ~15,000+ across backend, frontend, and infrastructure  
