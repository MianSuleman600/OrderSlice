# Frontend-Backend Readiness Report (Supabase-Only, February 22, 2026)

## Migration Summary
This project is now migrated to Supabase-only authentication.

Completed:
1. Removed legacy third-party auth SDK usage from app code.
2. Added Supabase auth/session API routes (`/api/auth/*`).
3. Replaced middleware auth checks with Supabase-cookie middleware.
4. Updated user-tenant mapping model to `auth_user_id`.
5. Removed external auth webhook dependency and route.
6. Kept API architecture as:
- frontend feature `services/*` call backend routes under `app/api/*`
- TanStack Query remains the frontend data layer.

## Auth APIs Now Used By Frontend

| API | Method | Used By | Status |
|---|---|---|---|
| `/api/auth/login` | `POST` | `src/features/auth/components/LoginForm.tsx` | Implemented |
| `/api/auth/register` | `POST` | `src/features/auth/components/RegisterForm.tsx` | Implemented |
| `/api/auth/logout` | `POST` | `src/features/home/components/ui/ProfileDropdown.tsx` | Implemented |
| `/api/auth/me` | `GET` | `src/features/auth/hooks/useShop.ts` | Implemented |
| `/api/auth/forgot-password` | `POST` | `src/features/auth/components/PasswordResetForm.tsx` | Implemented |
| `/api/auth/change-password` | `POST` | `src/features/auth/components/ChangePasswordForm.tsx` | Implemented |
| `/api/user/shop` | `GET` | `src/features/auth/hooks/useShop.ts`, onboarding pending page | Implemented |

## Lead + Invite APIs

| API | Method | Status | Notes |
|---|---|---|---|
| `/api/leads` | `POST` | Implemented | 3-field lead contract + throttling |
| `/api/invites` | `POST` | Implemented | Invite creation remains secret-guarded |

## Business APIs: Existing vs Backend Work

### Already present but mock/stub
- `app/api/shop/profile/route.ts` (mock in-memory)
- `app/api/notifications/route.ts` (mock in-memory)
- `app/api/notifications/read/route.ts` (mock in-memory)
- `app/api/notifications/stream/route.ts` (mock/generated events)
- `app/api/upload/image/route.ts` (`501` stub)
- `app/api/inventory/**` routes (`501` not implemented, validation shells only)

### Missing route groups (expected by services)
- `/api/menu-items*`
- `/api/categories*`
- `/api/banners*`
- `/api/dashboard/*`
- `/ws/dashboard`

## Backend APIs To Build In Node.js (Next Phase)

1. Menu + categories CRUD with tenant guards.
2. Banner CRUD with targeting/scheduling validation.
3. Inventory items/movements/recipes/modifiers/deduct-order with transactions and idempotency.
4. Dashboard metrics/graph/alerts/status.
5. WebSocket push channel for dashboard events.
6. Upload API integrated with Supabase Storage or signed object storage flow.
7. Notifications persisted and emitted from real event source (Supabase Realtime or queue/pubsub).

## Core Entities and Relationships

### Auth and tenancy
1. `shops`
2. `users`:
- `auth_user_id` unique
- `shop_id` FK -> `shops.id`
- `role`
3. `invites`:
- `token` unique
- `shop_id` FK -> `shops.id`
- `used`, `expires_at`
4. `leads`

### Product domain
1. `categories` -> `shops`
2. `menu_items` -> `shops`, `categories`
3. `menu_item_variants` -> `menu_items`
4. `menu_item_images` -> `menu_items`
5. `inventory_items` -> `shops`
6. `recipes` -> `shops`, `menu_items`
7. `recipe_ingredients` -> `recipes`, `inventory_items`
8. `inventory_modifiers` -> `shops`
9. `inventory_movements` -> `shops`, `inventory_items`
10. `orders` -> `shops`
11. `order_items` -> `orders`, `menu_items`
12. `notifications` -> `shops` (+ optional per-user read state)
13. `idempotency_keys` (or equivalent unique index strategy)

## Security Baseline

1. Keep session tokens in httpOnly cookies.
2. Resolve identity server-side from Supabase session.
3. Enforce `shop_id` scoping on every business query.
4. Never trust `shopId` in client payload without ownership check.
5. Use transactions for stock-affecting writes.
6. Enforce idempotency for order deduction endpoint.
7. Apply strict upload validation (mime, size, folder scope).
8. Move invite API from shared secret to RBAC admin authorization.

## Files That Should Stay Backend-Side / Be Replaced

1. `app/api/shop/profile/route.ts`
2. `app/api/notifications/route.ts`
3. `app/api/notifications/read/route.ts`
4. `app/api/notifications/stream/route.ts`
5. `app/api/upload/image/route.ts`
6. `app/api/inventory/**`
7. `src/features/menu/data/mockData.ts`
8. `src/features/inventory/data/mockData.ts`
9. `src/features/banners/data/mockData.ts`
10. `src/features/shop/data/mockProfiles.ts`
11. `src/features/notifications/data/mockNotifications.ts`
