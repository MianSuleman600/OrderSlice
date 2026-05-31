# Profile, Settings, Notifications, and Customer Discovery

## Settings split (admin side)
- Header dropdown: `Shop Profile & Branding`
  - Purpose: public-facing identity seen by customers.
  - Data: `shopName`, `logoUrl`, `bannerUrl`, `description`, support contact, address.
  - Route: `/dashboard/profile`.
- Sidebar settings: `Shop Settings`
  - Purpose: operational controls for fulfillment and recommendation logic.
  - Data: opening/closing time, timezone, location (`lat/lng`), service radius, auto-accept, pre-orders, open state.
  - Route: `/dashboard/settings`.

## Live notifications
- Frontend hook: `useLiveNotifications`.
  - Connection strategy:
    1. WebSocket if `NEXT_PUBLIC_NOTIFICATIONS_WS_URL` is defined.
    2. SSE fallback via `/api/notifications/stream`.
  - Snapshot source: `/api/notifications`.
  - Read actions: `/api/notifications/read`.
- Current implementation is mock/in-memory but backend contracts are stable.

## Customer-side nearby shops
- Endpoint: `/api/shops/discovery?lat=<>&lng=<>&radiusKm=<>`
- Filtering:
  - Haversine distance from customer location.
  - Shop appears only if inside both customer query radius and shop `serviceRadiusKm`.
- Returned card fields:
  - `shopName`, `bannerUrl`, `logoUrl`, `description`, `addressLine1`, `city`, `openingTime`, `closingTime`, `isOpenNow`, `distanceKm`.

## Backend production checklist
- Replace in-memory stores with Postgres tables:
  - `shops`, `shop_operational_settings`, `shop_branding`, `notifications`.
- Add pub/sub source for notifications:
  - Redis streams, Kafka, or Postgres `LISTEN/NOTIFY`.
- WebSocket gateway:
  - Authenticate by shop/session and subscribe to scoped channels.
- Geospatial:
  - Use PostGIS + `ST_DWithin` for nearby query scale.
- Access control:
  - Enforce tenant ownership for profile/settings/notifications writes.

