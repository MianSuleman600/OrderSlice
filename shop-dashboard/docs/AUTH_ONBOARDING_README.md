# Auth & Onboarding System (Supabase-Only)

This document explains how authentication and onboarding work in `shop-dashboard`.
The project now uses Supabase only for:
- authentication
- database
- storage integration points
- realtime integration points

## Architecture

### Identity and tenancy source of truth
- Supabase Auth is the source of truth for user identity/session.
- Supabase Postgres `public.users` maps identity to tenancy:
  - `auth_user_id -> shop_id -> role`

### Main implementation files
- Session/auth helpers: `lib/supabaseIdentity.ts`, `lib/supabaseSession.ts`
- Tenant helpers: `lib/supabaseAuth.ts`
- Middleware: `src/middleware.ts`
- Auth APIs:
  - `app/api/auth/login/route.ts`
  - `app/api/auth/register/route.ts`
  - `app/api/auth/logout/route.ts`
  - `app/api/auth/me/route.ts`
  - `app/api/auth/forgot-password/route.ts`
  - `app/api/auth/change-password/route.ts`
- Shop context APIs:
  - `app/api/user/shop/route.ts`
  - `app/api/auth/shop-context/route.ts` (legacy alias)

## Data Model

Schema SQL: `docs/supabase-auth-schema.sql`

### `public.leads`
- Captures early-access form submissions:
  - `name`
  - `shop_name`
  - `phone`

### `public.shops`
- Tenant master table.

### `public.invites`
- One-time onboarding tokens linked to `shops`.
- Key columns: `token`, `shop_id`, `used`, `expires_at`.

### `public.users`
- Tenant linkage:
  - `auth_user_id` unique (Supabase Auth user id)
  - `shop_id` foreign key to `shops`
  - `role` (`owner`/`admin`)

## End-to-End Flows

### 1) Lead capture
1. Landing page submits `POST /api/leads`.
2. API validates input and stores row in `public.leads`.

### 2) Invite generation
1. Admin creates a `shops` row.
2. Admin calls `POST /api/invites` with `x-admin-secret`.
3. API stores token in `public.invites`.
4. API returns `/register?invite=<token>`.

### 3) Registration (Supabase-only)
1. User opens `/register?invite=<token>`.
2. Frontend calls `POST /api/auth/register` with `email`, `password`, `inviteToken`.
3. Backend validates invite, creates Supabase Auth user, links `public.users`, marks invite used.
4. Backend creates session cookies and returns authenticated response.
5. Frontend redirects to `/dashboard`.

### 4) Login
1. Frontend calls `POST /api/auth/login`.
2. Backend exchanges credentials with Supabase Auth.
3. Backend sets secure httpOnly session cookies.
4. Frontend navigates to `/dashboard`.

### 5) Dashboard gating
1. Middleware checks Supabase session from cookies.
2. For dashboard routes, middleware verifies user-shop mapping.
3. If no mapping: redirect to `/onboarding-pending`.
4. `onboarding-pending` polls `GET /api/user/shop` until mapping exists.

### 6) Password reset/change
- Forgot password:
  - Frontend -> `POST /api/auth/forgot-password`
  - Backend triggers Supabase recovery email.
- Change password:
  - Frontend -> `POST /api/auth/change-password`
  - Backend validates current password and updates to new password.

## API Reference (Auth-related)

### `POST /api/auth/login`
- Public.
- Body: `{ email, password }`
- Success: sets session cookies.

### `POST /api/auth/register`
- Public (invite token required).
- Body: `{ email, password, inviteToken }`
- Success: creates user, links tenant, sets session cookies.

### `POST /api/auth/logout`
- Clears session cookies.

### `GET /api/auth/me`
- Returns authenticated Supabase user from session cookie.

### `POST /api/auth/forgot-password`
- Public.
- Sends Supabase password recovery email.

### `POST /api/auth/change-password`
- Auth required.
- Body: `{ oldPassword, newPassword }`

### `GET /api/user/shop`
- Auth required.
- Returns linked shop context.

## Middleware Rules

Implemented in `src/middleware.ts`.

- Public pages:
  - `/`
  - `/login*`, `/register*`, `/verify*`, `/forgot-password*`
- Public APIs:
  - `/api/leads*`
  - `/api/invites*`
  - `/api/auth/login`
  - `/api/auth/register`
  - `/api/auth/logout`
  - `/api/auth/me`
  - `/api/auth/forgot-password`
- All other routes require Supabase session.

## Security Notes

1. Session tokens are stored as httpOnly cookies.
2. Backend derives identity from session token; it does not trust client-provided user id.
3. Tenant isolation must be enforced by `shop_id` on all business routes.
4. `x-admin-secret` for invites is transitional and should be replaced by RBAC admin auth.
5. Public lead endpoint uses request throttling and validation.
