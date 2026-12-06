# Phase 2 report

## Done

- The home feed uses the selected saved address pin or delivery zone. GPS can suggest a nearby launch area, and changes the feed only after the customer confirms it. The picker works when location permission is denied or the phone is outside the launch area.
- The public zones endpoint lists active districts, towns and areas. The shops endpoint keeps its existing offset pagination and accepts `lat`/`lng` or `zoneId`. Coordinate requests prefilter and calculate distance in Postgres, use each shop's radius, and return open shops first. Pin-based results bypass shared caches and the PWA cache. Application request logs omit pin query parameters.
- The address form supports a zone, landmark, optional Leaflet pin, and recipient details. The backend validates the pin pair, checks active zones, and normalizes Pakistani mobile numbers for orders sent to someone else.
- Checkout displays the landmark and recipient and shows a change-address action if the shop cannot deliver to the selected pin. New customer delivery orders store a snapshot. Old orders still read their address relation when there is no snapshot.

## Bugs found and fixed

- The previous picker treated an automatically detected phone location as the delivery location and used a city center when a saved address lacked a pin. The selected destination now drives the feed and approximate centers never enter the distance filter.
- Home read only the first page of shops. It now offers additional pages for the same selected destination.

## Migrations and activation

- `20261205193000_customer_delivery_zones` adds the zone table, nullable zone references, recipient and landmark fields, delivery snapshots, and lookup indexes. It reuses existing `ShopSettings` coordinates and radius. The new table has RLS enabled for the Supabase project.
- Run the migration against a test database first. Then, from the backend directory, run:

  ```powershell
  npx prisma migrate deploy
  npx tsx scripts/seed-delivery-zones.ts
  npx tsx scripts/backfill-shop-delivery-zones.ts
  npx tsx scripts/backfill-shop-delivery-zones.ts --apply
  ```

- Review the dry-run output before `--apply`. The backfill only uses unique, case-insensitive exact names. Current launch data groups Aminpur Bangla, Dijkot and Khurrianwala under Faisalabad as delivery areas. Confirm this operational grouping and coordinate placeholders before launch. The Aminpur pin uses the PITB toll plaza as an approximate map starting point. [PITB location list](https://pitb.gov.pk/system/files/PQ-SC-FSD-03OCT23.pdf#page=28)
- Production migration, seeding and deployment have not been run.

## Dependencies

- Leaflet 1.9.4 and development-only `@types/leaflet`. Leaflet's distributed JS and CSS measure about 45 KiB gzip combined before app bundling. The map loads only when opened in the address form. Tiles load on demand and show attribution. [OpenStreetMap tile policy](https://operations.osmfoundation.org/policies/tiles/)

## Verification

- Backend build and type check passed. Full Vitest suite passed, 255 tests. Added tests cover zone nesting and inactive branches, pin validation, delivery radius rejection, phone normalization and location log redaction. Backend lint has no ESLint config.
- The additive migration and actual SQL passed against a disposable PGlite database. The check covered existing rows, RLS, per-shop radius, open-first sorting, pagination, search, and longitude wrap.
- Customer Next.js production build and type check, the Cloudflare vinext build, two service worker regression tests, and all 23 customer Playwright tests passed. Playwright used installed Chrome on localhost. The new regression confirmed the Aminpur Bangla feed persists across reloads with Dubai GPS. Focused lint passed for the location and map components. Repository lint still reports issues.

## Manual checks

1. Open the home page with GPS denied. Choose Faisalabad, then Aminpur Bangla. Verify only shops assigned there or in its child areas appear.
2. Save a delivery address with a map pin, landmark and recipient. Open checkout on another phone or from an overseas location. Verify the selected delivery pin determines availability.
3. Try checkout with a pin outside a shop's radius. Change the address and retry. Once a test order is placed, edit its saved address and confirm the order detail still shows the original snapshot.

## Owner decisions

- Checkout retains the legacy behavior for addresses or shops without pins. Confirm whether each launch shop can accept those orders manually or should require a verified pin before launch.
