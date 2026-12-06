# OrderSlice customer audit

## Phase 1 report

### Existing features

| Feature | Entry points |
| --- | --- |
| Home, search, cuisine filters and delivery location | `customer-app/app/page.tsx`, `customer-app/src/features/home`, `customer-app/src/providers/LocationContext.tsx`, `customer-app/src/components/LocationSheet.tsx` |
| Shop profiles, hours, menus, deals, item variants and modifiers | `customer-app/app/shop`, `customer-app/src/features/shop-detail`, `backend-dashboad/src/customer/shops`, `backend-dashboad/prisma/schema.prisma` |
| Public recipe ingredients and visual badges | `backend-dashboad/src/customer/shops/shops.service.ts`, `customer-app/src/features/shop-detail/components/IngredientBadges.tsx` |
| Customer registration, sign-in, password reset and Google callback | `customer-app/app/login`, `customer-app/app/auth/callback`, `customer-app/app/customer/reset-password`, `customer-app/features/auth` |
| Cart, delivery, takeaway and dine-in checkout with cash and online providers | `customer-app/app/cart/page.tsx`, `backend-dashboad/src/customer/cart`, `backend-dashboad/src/customer/orders`, `backend-dashboad/src/customer/payments` |
| Order history, comments, delivery confirmation and realtime order updates | `customer-app/app/orders`, `backend-dashboad/src/customer/comments`, `backend-dashboad/src/core/realtime/socketServer.ts` |
| Customer profile, addresses, saved shops and loyalty | `customer-app/app/profile`, `customer-app/app/stash`, `backend-dashboad/src/customer/addresses`, `backend-dashboad/src/customer/saved`, `backend-dashboad/src/customer/loyalty` |
| Notifications, preferences and device tokens | `customer-app/app/notifications`, `backend-dashboad/src/customer/notifications` |
| Reviews and support, privacy and terms | `backend-dashboad/src/customer/reviews`, `customer-app/app/support`, `customer-app/app/privacy`, `customer-app/app/terms` |
| PWA, shell and media caches, offline queue and splash | `customer-app/app/manifest.ts`, `customer-app/public/service-worker.js`, `customer-app/lib/offlineSync.ts`, `customer-app/src/components/SplashScreenGate.tsx` |

### Bugs found and fixed

| Severity | Finding and fix |
| --- | --- |
| High | `backend-dashboad/src/customer/orders/orders.schema.ts:8` and `orders.service.ts:312` allowed a delivery request to skip address ownership and radius checks by omitting `addressId`. Delivery now requires a valid address ID. Takeaway and dine-in retain their existing address requirements. |
| High | `customer-app/public/service-worker.js:223`, `customer-app/features/orders/hooks/useOrders.ts:43` and `customer-app/lib/offlineSync.ts:45` could replay an order with a new key after a lost response, use a later session, report conflict as success, or treat a 202 as a created order. Checkout now sends its key and account before the first request, the worker preserves them, replay rejects account mismatches, and queued responses are handled separately. Older queue entries without an account require a new checkout after checking order history. |
| High | `customer-app/src/features/shop-detail/components/IngredientBadges.tsx:43` guessed ingredients and allergen claims from titles, descriptions and category defaults. The grid now renders only recipe ingredients supplied by the shop and asks customers to check allergens with the shop. |

### Findings deferred to later phases

| Severity | Finding |
| --- | --- |
| Medium | `shops.schema.ts:6` and `shops.controller.ts:8` already support `limit`, `offset` and total count. There is no zone or radius filter. Home calls the first page in `customer-app/app/page.tsx:723`, so local filtering can miss additional results. |
| Medium | `backend-dashboad/prisma/schema.prisma:252` stores a free-text city. Coordinates and radius already belong to `ShopSettings` around line 283. Add zones and indexes for the verified query shape in Phase 2. |
| Medium | `schema.prisma:594` stores an address relation. `customer-app/app/orders/[orderId]/page.tsx:310` displays the current address, so edits change the historical display. Phase 2 should snapshot at creation and keep a legacy fallback. Old values cannot be reconstructed reliably. |
| Medium | `customer-app/src/providers/LocationContext.tsx:138` rejects non-Pakistan IP as a suggestion. Home has an unset-location state and default shop results. GPS still participates in distance and sorting (`app/page.tsx:829`), so a selected delivery destination needs to become authoritative in Phase 2. |
| Medium | `backend-dashboad/src/utils/geo.utils.ts:50` permits delivery when coordinates are missing. The brief allows optional pins. Decide how to handle ungeocoded addresses and shops before enforcing radius for every delivery. |
| Medium | `customer-app/app/manifest.ts:11` and `src/components/SplashScreenGate.tsx:46` use different brand colors. The overlay starts before the session check and waits 1450 ms plus animation. Children remain mounted, so the overlay does not gate initial fetches. Android flash and splash transitions need device verification in Phase 7. |
| Medium | `customer-app/i18n/request.ts:1` already uses `next-intl`. Home, cart, checkout, order status and profile still contain literal English. Migrate those strings in Phase 5. |
| Medium | `backend-dashboad/src/utils/multer.ts:42` imposes an upload byte limit and `src/features/Upload/media.process.ts:20` checks pixels and produces WebP variants. There is no verified 100 KB delivery budget for all customer responses. Measure actual variants and legacy URLs before rollout. |

### Controls confirmed by code review

- Customer routes require authentication. Order and address repositories filter by `customerId`, and order and address parameter schemas validate IDs. Socket.IO derives its single room from the verified session in `backend-dashboad/src/core/realtime/socketServer.ts:58` and `:97`.
- Order pricing reloads live menu items, variants and deals in `backend-dashboad/src/customer/orders/orders.service.ts:169`. Order creation uses a transaction and a customer-scoped unique idempotency key (`schema.prisma:615`). Address customer and order customer/shop indexes already exist.

### Migrations and dependencies

- No database migration or package dependency added. The asset folder contains image specifications only.

### Verification

- Customer: service worker regression tests cover preserving the original checkout identity and key after a lost response and rejecting unbound requests.
- Backend: new schema tests cover missing delivery addresses, valid delivery addresses and takeaway. The focused schema and tenancy run passed 10 tests.
- Customer production build passed, including its TypeScript check. The two new worker tests passed. Repository lint failed on existing source issues and also scanned generated `.cloudflare` output. Customer Playwright did not start because port 3000 was already in use.
- Backend production build and standalone type check passed. Full Vitest run reported 201 passed and 49 failed in the restricted environment, with loopback `EACCES` failures. The permission review for a rerun timed out. Backend lint could not start because there is no ESLint configuration.
- Fix commit names: pending. The checkout changes are ready to stage separately. The ingredient component and its caller were already part of other workspace edits, so they remain in the working tree.

### Manual checks

1. Select a delivery address and submit a test order. Interrupt the connection around submit, reconnect, and confirm exactly one order is present.
2. Switch accounts before reconnection. Confirm the queued order is never placed for the second account.
3. Open menu items with and without a public recipe. Confirm images or badges never suggest an unlisted ingredient or guarantee allergen safety.

### Questions for the owner

- In Phase 2, should a delivery address with a selected zone but no pin be allowed when a shop cannot check distance?
