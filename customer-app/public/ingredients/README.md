# Ingredient images

Use the WebP files already in this folder. Keep any future source originals outside `public` and name finished files by ingredient slug.

| File | Purpose | Budget |
| --- | --- | --- |
| `<slug>.webp` | 150 × 150 ingredient badge | 15 KiB |
| `<slug>@400.webp` | 400 × 400 image for the enlarged view | 40 KiB |

Register existing image names from [manifest.json](manifest.json) when wiring up the ingredient library. Use the slug from the photo itself, such as `mozzarella-cheese`, `mayonnaise`, or `french-fries`. Use a generic icon for ingredients without a matching file.

- For cutouts, upload a finished WebP with an alpha channel. The current batch preserved its source backgrounds.
- Use `/ingredients/<slug>.webp` on the badge. Set explicit dimensions and lazy load below the fold. Mount the 400px image when the ingredient detail opens so the browser does not download the large image for every badge.
- Keep vector UI icons as SVG. Keep raw photos and design archives outside the public tree before publishing so the static asset upload does not include both originals and optimized copies.

## Current batch

56 source photos produced 112 WebPs. All dimensions and size caps were checked. The largest 150px image was 4.9 KiB and the largest 400px image was 27.2 KiB.
