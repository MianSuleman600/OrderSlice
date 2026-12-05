# OrderSlice — Media System Refactor Plan (for Codex)

> **How to use this file**
> - Put this file in the repo root as `docs/MEDIA_REFACTOR_PLAN.md`.
> - Give Codex **one phase at a time**: "Read `docs/MEDIA_REFACTOR_PLAN.md`, section 0 (Ground rules) and Phase N. Implement only Phase N."
> - After each phase: run the app, run the phase's **Acceptance checks**, commit, then start the next phase.
> - Do not skip phases. Each phase depends on the previous one.

---

## 0. Ground rules (Codex must follow these in every phase)

**Project context**
- Multi-tenant fast-food marketplace, **mobile-first PWA**, users mostly in **Pakistan** (slow/unstable 3G/4G, prepaid data, many low-RAM Android phones, some old iPhones on iOS 12).
- Repos / apps:
  - `backend-dashboad/` — Express + Prisma + Supabase Storage (bucket `shop-images`), sharp, multer.
  - `shop-dashboard/` — Next.js, used by shop owners/managers.
  - `customer-app/` — Next.js PWA, used by customers.
  - `shop-admin/` — Next.js, platform admin.
- Current upload endpoint: `POST /api/v1/upload/image?folder=...` → `upload.controller.ts` → `upload.service.ts` → returns `{ url, key }`.
- Storage layout: `shop-images/shops/{SHOP_ID}/{folder}/...` and `shop-images/customers/{CUSTOMER_ID}/general/...`.

**Rules**
1. **Read before writing.** Before changing a file, read it and every file that imports it. List what you will change before changing it.
2. **Do not break existing data or APIs.** Old records that only have `imageUrl` must keep working until Phase 8 is done. Use *expand → migrate → contract*: add new fields first, keep old fields, remove nothing in this refactor.
3. **Only touch what the phase asks for.** No drive-by refactors, no renaming unrelated things, no formatting changes to unrelated code.
4. **TypeScript strict.** No `any` unless unavoidable (add a comment why). Validate all request input with the project's existing validation library (zod if present).
5. **Never trust the client.** Shop ID, customer ID and folder always come from the authenticated session/server, never from the request body.
6. **Errors are visible.** Never swallow errors silently. Backend returns `{ error: { code, message } }` with correct HTTP status. Frontend shows a user-friendly message.
7. **New dependencies:** only the ones named in the phase. If you think another is needed, stop and say so.
8. **Prisma migrations** must be additive (new tables / nullable columns). No destructive migration.
9. At the end of each phase, print: files changed, migration names, env vars added, and how to test manually.

---

## Phase 1 — Fix the image processing pipeline (backend only)

**Files:** `backend-dashboad/src/features/Upload/upload.service.ts`, `upload.controller.ts`, `upload.routes.ts`, `src/utils/multer.ts`

**Steps**
1. Create a single config object `MEDIA_PROFILES` in a new file `src/features/Upload/media.config.ts`:
   ```ts
   export const ALLOWED_FOLDERS = ['menu-items','categories','shop-branding','banners','deals','general'] as const;
   export type MediaFolder = typeof ALLOWED_FOLDERS[number];

   export const MEDIA_PROFILES: Record<MediaFolder, {
     widths: number[];          // variants to generate
     quality: number;           // webp quality
     lossless?: boolean;        // logos/branding
     minWidth: number;          // reject smaller source images
   }> = {
     'menu-items':    { widths: [320, 640, 1280], quality: 78, minWidth: 400 },
     'categories':    { widths: [160, 320, 640],  quality: 78, minWidth: 200 },
     'shop-branding': { widths: [128, 256, 512],  quality: 90, lossless: true, minWidth: 128 },
     'banners':       { widths: [640, 1280, 1920],quality: 88, minWidth: 800 },
     'deals':         { widths: [320, 640, 1280], quality: 78, minWidth: 400 },
     'general':       { widths: [320, 640, 1280], quality: 78, minWidth: 200 },
   };
   export const IMMUTABLE_CACHE = '31536000'; // 1 year, keys never change
   ```
   (Phase 1 still produces **one** output file using the **largest** width of the profile. Multiple variants come in Phase 4.)
2. **Folder param:** read `folder` from `req.query.folder` **or** `req.body.folder` (query wins). Validate it against `ALLOWED_FOLDERS`; if missing use `general`; if invalid return `400 INVALID_FOLDER`. Never build a path from an unvalidated string.
3. **Sharp pipeline** — replace the current processing with:
   ```ts
   const img = sharp(buffer, { limitInputPixels: 25_000_000, failOn: 'error' });
   const meta = await img.metadata();
   // reject if meta.width/height missing, > 5000, or < profile.minWidth
   const out = await img
     .rotate()                                   // MUST be first: applies EXIF orientation (phone photos)
     .resize({ width: maxW, height: maxW, fit: 'inside', withoutEnlargement: true })
     .webp(profile.lossless ? { lossless: true } : { quality: profile.quality, effort: 4 })
     .toBuffer({ resolveWithObject: true });     // gives final width/height
   ```
   - Metadata (EXIF/GPS) must be stripped (sharp default — do not call `withMetadata()`).
   - GIF: process first frame only and document this in a code comment.
4. **Supabase upload options** — always pass:
   ```ts
   { contentType: 'image/webp', cacheControl: IMMUTABLE_CACHE, upsert: false }
   ```
5. Return `{ url, key, width, height, bytes }` (keep `url` and `key` for backward compatibility).
6. Error codes: `FILE_TOO_LARGE (413)`, `UNSUPPORTED_TYPE (415)`, `IMAGE_TOO_SMALL (422)`, `IMAGE_TOO_LARGE_DIMENSIONS (422)`, `INVALID_FOLDER (400)`, `UPLOAD_FAILED (502)`.
7. Keep the 5 MB server limit for now (client compression in Phase 3 makes real uploads ~300–600 KB). If the backend is deployed on Vercel serverless, note that the body limit there is ~4.5 MB and set server limit to 4 MB.

**Acceptance checks**
- Upload a portrait photo taken on an Android phone and an iPhone → stored image is upright.
- Response header of the stored file: `content-type: image/webp`, `cache-control: max-age=31536000`.
- `?folder=banners` lands in `shops/{id}/banners/`; `?folder=../x` → 400.
- Logo PNG with transparency keeps transparency and has no blur around text.

---

## Phase 2 — Fix avatar flows (customer + admin)

**Files:** `customer-app/app/profile/page.tsx`, `backend-dashboad/src/customer/users/users.route.ts` (+ its service), `shop-admin/src/features/profile/components/AdminProfile.tsx`, `backend-dashboad/src/admin/profile/profile.service.ts`

**Steps**
1. **Customer avatar (frontend):** check `response.ok`; on failure revert the preview to the previous avatar and show a toast "Photo upload failed, please try again". Remove silent `catch {}`. Revoke object URLs (`URL.revokeObjectURL`) on change/unmount.
2. **Customer avatar (backend):** use the same processing function from Phase 1 with an `avatar` profile: widths `[96, 256]` (Phase 1: single 256), quality 80, `fit: 'cover'` square crop. When a new avatar is saved, queue the old file for deletion (just log it for now; real cleanup in Phase 7).
3. **Admin avatar:** stop using `FileReader.readAsDataURL` + base64 in JSON. Upload the file through a new admin upload route (`POST /api/v1/admin/profile/avatar`, multipart) that uses the same processing service and stores under `admins/{ADMIN_ID}/avatar/`. Save only the returned key/URL in `avatarUrl`.
4. **Admin cover:** persist `bannerUrl` in `profile.service.ts` (update + return it in the response). Same upload route pattern: `POST /api/v1/admin/profile/cover`.
5. Write a one-time script `scripts/migrate-admin-base64-avatars.ts`: for each admin whose `avatarUrl` starts with `data:image/`, decode → process → upload → replace with URL. Dry-run flag `--dry-run` by default.
6. Make sure the Express JSON body limit is back to a normal value (e.g. `1mb`) if it was raised for base64.

**Acceptance checks**
- Turn on airplane mode mid-upload in customer app → error toast, old avatar still shown.
- Admin avatar + cover survive page reload.
- No `data:image` strings left in DB after running the script.

---

## Phase 3 — Reliable mobile upload on the client (`useImageUpload` hook)

**New dependency (frontend only):** `browser-image-compression`

**Files:** create `src/lib/media/useImageUpload.ts` and `src/lib/media/ImageUploader.tsx` in `shop-dashboard` first. Then copy into `customer-app` and `shop-admin` where uploads exist. Replace `shop-dashboard/src/features/menu/components/shared/ImageUpload.tsx` internals with the new hook. Fix `bannerService.ts` to send `folder` as a query param.

**Hook behaviour (implement exactly):**
1. **Pre-checks** on the original file:
   - Accept `image/jpeg, image/png, image/webp, image/gif`. If the type is `image/heic`/`image/heif` or the name ends with `.heic/.heif`, show: "iPhone HEIC photos are not supported. Please choose a JPG or PNG photo." (Try `createImageBitmap` first — if the browser can decode it, continue.)
   - Reject originals > 25 MB (before compression).
2. **Compress in the browser** before upload (skip GIFs):
   ```ts
   imageCompression(file, { maxWidthOrHeight: 2048, maxSizeMB: 0.8, initialQuality: 0.85,
     useWebWorker: true, fileType: 'image/jpeg', exifOrientation: undefined })
   ```
   For `shop-branding` folder keep PNG (`fileType: 'image/png'`, maxWidthOrHeight 1024).
3. **Preview:** `URL.createObjectURL(compressedFile)`; revoke the previous one and on unmount. Never use data URLs.
4. **Upload with XHR (or axios)** to get progress: expose `progress` 0–100.
5. **Retry:** network errors and 5xx → retry up to 3 times with backoff 1s, 3s, 7s. 4xx → no retry, show server `message`.
6. **Abort / race safety:**
   - Each call gets an incrementing `requestId`. Keep `latestRequestId` in a ref.
   - Selecting a new file aborts the previous request (`AbortController` / `xhr.abort()`).
   - When a response arrives, ignore it if `requestId !== latestRequestId`.
   - Abort on unmount.
7. **State exposed:** `{ status: 'idle'|'compressing'|'uploading'|'done'|'error', progress, previewUrl, result: { assetId?, url, key, width, height } | null, error, upload(file), cancel(), retry(), reset() }`.
8. **Form integration:** every form that uses an uploader must **disable the Save button** while `status` is `compressing` or `uploading`, with label "Uploading photo… 45%".
9. **Optional crop step** (in `ImageUploader.tsx`, use `react-easy-crop` — allowed dependency): fixed aspect by folder: menu-items 4:3, categories 1:1, shop-branding logo 1:1, shop cover/banners 16:9. Crop is applied on canvas before compression.

**Acceptance checks**
- A 12 MB phone photo uploads as < 1 MB, with a visible progress bar.
- Pick photo A, then quickly photo B → B is the final image every time.
- Chrome DevTools "Slow 3G" + offline toggle → retries, then a clear error with a Retry button.
- Save button is disabled during upload.

---

## Phase 4 — `MediaAsset` model + multiple size variants + blurhash

**New dependency (backend):** `blurhash` (or `thumbhash`)

**Prisma schema (additive):**
```prisma
enum MediaStatus { PENDING ATTACHED DELETED }
enum MediaOwnerType { SHOP CUSTOMER ADMIN }

model MediaAsset {
  id         String         @id @default(cuid())
  ownerType  MediaOwnerType
  ownerId    String         // shopId / customerId / adminId
  folder     String         // one of ALLOWED_FOLDERS or 'avatar'
  baseKey    String         @unique  // e.g. shops/12/menu-items/ckx123
  widths     Int[]          // generated widths, e.g. [320,640,1280]
  width      Int            // largest variant width
  height     Int
  bytes      Int            // total bytes of all variants
  blurhash   String?
  hasJpegFallback Boolean   @default(false)
  status     MediaStatus    @default(PENDING)
  attachedAt DateTime?
  deletedAt  DateTime?
  createdAt  DateTime       @default(now())
  @@index([ownerType, ownerId, status])
  @@index([status, createdAt])
}
```

**Key layout (immutable, never overwritten):**
```
shops/{shopId}/{folder}/{assetId}/{width}.webp     e.g. .../ckx123/320.webp
shops/{shopId}/{folder}/{assetId}/{largest}.jpg    JPEG fallback (only for menu-items, banners)
```

**Steps**
1. In `upload.service.ts`, after validation and `.rotate()`, generate **all widths** from the profile (skip widths larger than the source; always keep at least one). Upload all in parallel (`Promise.all`); if any fails, delete the ones already uploaded and return 502.
2. Generate one JPEG fallback (quality 80) at the largest width for `menu-items` and `banners` (for old iPhones on iOS < 14 which cannot show WebP).
3. Compute blurhash from a 32px-wide version (components 4x3).
4. Create a `MediaAsset` row with `status: PENDING`.
5. Response: `{ assetId, key: baseKey, url /* largest webp, legacy */, width, height, blurhash, widths }`.
6. Create `src/features/Upload/media.url.ts`:
   ```ts
   export function mediaUrl(baseKey: string, width: number, ext: 'webp'|'jpg' = 'webp'): string
   export function mediaSrcSet(asset: { baseKey: string; widths: number[] }): string // "url 320w, url 640w, ..."
   ```
   Base URL comes from env `MEDIA_PUBLIC_BASE_URL` (default: Supabase public bucket URL). Later this can be `https://img.yourdomain.pk` without any DB change.
7. Per-owner limits: max 30 uploads / 10 min per shop (use existing rate limiter or `express-rate-limit` if already installed), and a soft storage quota per shop (env `SHOP_MEDIA_QUOTA_MB`, default 500) checked by summing `bytes` of non-deleted assets.

**Acceptance checks**
- One upload creates 3 webp files (+ 1 jpg for menu items) and one `MediaAsset` row with status PENDING.
- `mediaSrcSet` output matches stored files.

---

## Phase 5 — Attach assets by ID with ownership check (stop accepting raw URLs)

**Prisma (additive):** add nullable relations, keep existing `imageUrl` columns:
```prisma
MenuItem    { imageAssetId  String? ; imageAsset  MediaAsset? @relation(...) }
Category    { imageAssetId  String? ... }
ShopProfile { logoAssetId   String? ; bannerAssetId String? ... }
Banner      { imageAssetId  String? ... }
Deal        { imageAssetId  String? ... }
Profile     { avatarAssetId String? ... }   // customer
```

**Steps**
1. Create `src/features/Upload/media.attach.ts`:
   ```ts
   attachAsset(tx, { assetId, ownerType, ownerId, allowedFolders }): Promise<MediaAsset>
   ```
   - Load asset inside the same Prisma transaction.
   - Throw `403 ASSET_NOT_OWNED` if `ownerType/ownerId` don't match the session.
   - Throw `422 ASSET_INVALID` if status is `DELETED` or folder not allowed for this field.
   - Set `status: ATTACHED, attachedAt: now()`.
   - Return the asset.
2. Update create/update services (menu items `items.service.ts`, categories, shop profile, banners, deals, customer avatar): accept `imageAssetId` (validated cuid). Inside the transaction: attach new asset → set `imageAssetId` → **also set legacy `imageUrl = mediaUrl(baseKey, largest)`** so old clients keep working → if there was a previous asset, call `scheduleRelease(oldAssetId)` (Phase 7; for now a no-op that logs).
3. **Reject raw URLs from clients.** If a request contains `imageUrl` that is not equal to the current stored value, return `400 USE_ASSET_ID`. (Keep reading old `imageUrl` from DB; just never accept a new one.)
4. Notifications: accept `imageAssetId` only; build the URL server-side; must belong to the shop.
5. **API response shape** for every image field (add, don't remove the old field):
   ```json
   "imageUrl": "https://…/1280.webp",
   "image": { "src": "…/640.webp", "srcSet": "…320w, …640w, …1280w",
              "width": 1280, "height": 960, "blurhash": "LKO2?U%2Tw=w]~RBVZRi};RPxuwH",
              "fallback": "…/1280.jpg" }
   ```
   For legacy records without an asset: `image: { src: imageUrl, srcSet: null, width: null, height: null, blurhash: null }`.
6. Update the shop-dashboard forms to send `imageAssetId` from the hook result instead of `imageUrl`.

**Acceptance checks**
- Shop A sending Shop B's `assetId` → 403.
- Sending an external `imageUrl` → 400.
- Old menu items with only `imageUrl` still render in customer app.

---

## Phase 6 — One `<AppImage>` component for display (customer-app first)

**Files:** create `customer-app/src/components/media/AppImage.tsx`, then replace image rendering in menu lists, item detail, shop header/banner, deals, avatars, navbar. Copy to shop-dashboard after.

**Component contract**
```tsx
<AppImage
  image={item.image}            // shape from Phase 5
  alt="Zinger Burger"
  sizes="(min-width:1024px) 300px, (min-width:640px) 45vw, 92vw"
  aspectRatio="4/3"             // reserves space, no layout shift
  priority={false}              // true only for the first visible banner/cover (LCP)
  fallback="item"               // which placeholder to show on missing/error
/>
```
**Behaviour**
1. Render a plain `<picture>`: `<source type="image/webp" srcSet={image.srcSet} sizes={sizes}>` + `<img src={image.fallback ?? image.src}>`. Use `loading="lazy"` and `decoding="async"` unless `priority`, then `fetchPriority="high"` and no lazy.
   (Do **not** route these through `next/image` optimizer — variants already exist; set `unoptimized` if `next/image` is required somewhere.)
2. Blurhash placeholder: decode to a tiny canvas/data URL (use `react-blurhash` or decode util) as CSS background until `onLoad`.
3. `onError` → swap to local placeholder (`/placeholders/food.svg`, `/placeholders/shop.svg`, `/placeholders/avatar.svg`) once (guard against loops).
4. **Data Saver:** if `navigator.connection?.saveData` or `effectiveType` is `'2g'|'slow-2g'|'3g'`, override `sizes` to request the smallest variant (e.g. `sizes="160px"`) for non-priority images.
5. Item detail fallback order: detail image → item image → **neutral food placeholder with the item name** (remove the shop-banner fallback).
6. Remove all remaining plain `<img>` tags for uploaded media and the `unsplash` remote pattern from `next.config.ts` in production.

**Acceptance checks**
- Lighthouse mobile on a shop menu page: no "Properly size images" warning; CLS ≈ 0.
- Menu page with 40 items transfers < 1.5 MB of images on first load (DevTools, mobile viewport).
- Break one image URL manually → placeholder shows, no infinite error loop.

---

## Phase 7 — Lifecycle: release, garbage collection, order snapshots

**Prisma (additive):** `OrderItem { imageKey String? }` (stores `baseKey` at order time).

**Steps**
1. When an order is created, copy the item's `imageAsset.baseKey` (or legacy key) into `OrderItem.imageKey`.
2. `scheduleRelease(assetId)`: set `status: DELETED, deletedAt: now()` **only after** the DB transaction that replaced it committed. Never delete files inside the request.
3. Deleting a menu item / banner / deal → release its asset the same way.
4. New job `src/jobs/mediaGc.ts` (node-cron or existing scheduler, nightly 03:00 PKT):
   - `PENDING` older than 24 h → delete files + mark DELETED.
   - `DELETED` older than 30 days **and** `baseKey` not referenced by any `OrderItem.imageKey` → delete all variant files from storage, then delete the row.
   - Batch size 200, log counts, idempotent (safe to run twice).
5. Shop closed/deleted → mark all its assets DELETED (files removed by GC after 30 days unless referenced by orders).
6. Fix `shop-dashboard ImageUpload.tsx` remove/replace: only clears the form value; actual release happens server-side on save. Delete the outdated "no delete endpoint" comment.

**Acceptance checks**
- Replace a menu image → old asset becomes DELETED; files still exist; after GC with `--force-age` flag they are removed.
- An order placed with the old image still shows its image after replacement.

---

## Phase 8 — Migrate legacy images

Script `scripts/migrate-legacy-media.ts` (flags: `--dry-run` default, `--shop <id>`, `--limit <n>`):
1. Find records with `imageUrl` set and no `*AssetId` (MenuItem, Category, ShopProfile logo/banner, Banner, Deal, Profile avatar).
2. Download the file (from Supabase or old paths like `menu-items/filename`), run the Phase 4 pipeline, create a `MediaAsset` with `status: ATTACHED` owned by the correct shop, set the `*AssetId` and update `imageUrl` to the new largest variant.
3. Skip and log external URLs (Unsplash, FileDog, others) into `migration-report.json` for manual review.
4. Do **not** delete old files in this script. A separate later step removes them after 2 weeks.
5. Resume-safe: process in batches of 50, skip records already migrated.

---

## Phase 9 — PWA, push notifications and offline images

**Files:** `customer-app/public/*`, `customer-app/public/service-worker.js`, `customer-app/public/firebase-messaging-sw.js`, manifests in all apps.

1. Add PNG icons: `icons/icon-192.png`, `icons/icon-512.png`, `icons/maskable-512.png`, `apple-touch-icon.png` (180x180), `icons/badge-96.png` (monochrome white on transparent). Keep SVGs too. Update manifests and `<link rel="apple-touch-icon">`.
2. `firebase-messaging-sw.js`: use `/icons/icon-192.png` and `badge: '/icons/badge-96.png'`. Notification `image` only if it is an https URL from `MEDIA_PUBLIC_BASE_URL`.
3. Service worker runtime caching for media origin (`MEDIA_PUBLIC_BASE_URL` host):
   - Strategy: cache-first, cache name `media-v1`, max 300 entries, max age 30 days, evict oldest; on quota error clear `media-v1`.
   - Only cache responses with `status === 200` (not opaque). Add `crossOrigin="anonymous"` on `<img>`/`<source>` in `AppImage` and make sure bucket/CDN returns `Access-Control-Allow-Origin`.
4. Existing same-origin static cache: add a version name (`static-v{BUILD_ID}`), delete old caches on `activate`, never cache HTML or `/api/*` with cache-first.

---

## Phase 10 — Security hardening and clean-up

1. **Supabase Storage policies:** write `supabase/policies/storage.sql` and verify in the dashboard: on `storage.objects` for bucket `shop-images` there is **no** INSERT/UPDATE/DELETE policy for `anon` or `authenticated`. Only the backend (service role) writes. Public SELECT allowed.
2. **Private bucket** `private-docs` (not public) reserved for payment screenshots / CNIC / verification docs; access only via signed URLs (5 min). Do not implement features, just create the bucket config + a helper `getSignedDocUrl(key)`.
3. Remove the `NEXT_PUBLIC_FILEDOG_UPLOAD_URL` branch from `shopService.ts`; branding always uses the backend upload.
4. Backend never logs file contents or full signed URLs.
5. Add a "Report image" action on shop banners and menu images in customer-app that creates a moderation record (simple table `MediaReport { assetId, reporterId, reason, createdAt }`), visible in shop-admin.

---

## Final test checklist (run after all phases)

- [ ] Android portrait photo → upright everywhere.
- [ ] 12 MB photo on throttled "Fast 3G" → uploads with progress in < 20 s.
- [ ] Double-select race → last chosen photo wins.
- [ ] Save disabled during upload.
- [ ] Shop A cannot attach Shop B's asset; raw URLs rejected.
- [ ] Menu page (40 items) < 1.5 MB images; LCP image has `fetchpriority=high`.
- [ ] Old iPhone (Safari < 14, or test by disabling WebP) shows JPEG fallback.
- [ ] Data Saver on → smallest variants loaded.
- [ ] Broken URL → placeholder.
- [ ] Offline after visiting a menu → images still show.
- [ ] Push notification shows icon on Android.
- [ ] Replaced image: old order still shows old image; GC removes unreferenced files after 30 days.
- [ ] No `data:image` in DB; no unused files older than 24 h in PENDING.