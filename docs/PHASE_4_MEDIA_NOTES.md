# Phase 4 menu photo upload requirement

- Resize shop menu photos to a maximum long edge of 1200px in the browser and encode WebP before upload. On the server, validate the real image bytes and reject non-image uploads. Enforce byte and pixel limits with Sharp, generate 200px, 600px and 1200px variants when the source is large enough, and serve them with `srcset` and `sizes`.
- The existing upload flow already compresses images in the browser and validates/resizes them on the server. It uses different dimensions and writes to Supabase Storage. Reuse that flow for the Phase 4 change. If moving to R2 as specified, implement it as a storage change that also preserves URLs for existing uploads.
- Ingredient photos are served directly from the existing static WebP files.
