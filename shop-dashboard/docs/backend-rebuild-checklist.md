# Backend Rebuild Checklist

The backend/server files were removed so you can re-create them manually.

## Deleted backend files
- app/api/auth/shop-context/route.ts
- app/api/inventory/_lib/routeUtils.ts
- app/api/inventory/_lib/schemas.ts
- app/api/inventory/deduct-order/route.ts
- app/api/inventory/items/[itemId]/adjust/route.ts
- app/api/inventory/items/[itemId]/route.ts
- app/api/inventory/items/route.ts
- app/api/inventory/menu-availability/route.ts
- app/api/inventory/modifiers/route.ts
- app/api/inventory/movements/route.ts
- app/api/inventory/recipes/route.ts
- app/api/inventory/recipes/sync/route.ts
- app/api/inventory/recipes/upsert/route.ts
- app/api/invites/route.ts
- app/api/leads/route.ts
- app/api/notifications/read/route.ts
- app/api/notifications/route.ts
- app/api/notifications/stream/route.ts
- app/api/shop/profile/route.ts
- app/api/shops/discovery/route.ts
- app/api/upload/image/route.ts
- app/api/user/shop/route.ts
- app/api/webhooks/clerk/route.ts
- lib/supabaseAuth.ts
- lib/supabaseIdentity.ts
- lib/supabaseSession.ts
- src/middleware.ts

## API endpoints currently referenced by frontend
- /api/auth/change-password
- /api/auth/forgot-password
- /api/auth/login
- /api/auth/logout
- /api/auth/me
- /api/auth/register
- /api/dashboard/alerts
- /api/dashboard/graph
- /api/dashboard/metrics
- /api/dashboard/status
- /api/leads
- /api/notifications
- /api/notifications/read
- /api/notifications/stream
- /api/user/shop

## Notes
- Frontend components and pages are intentionally kept.
- Recreate only the backend routes you need under app/api.
