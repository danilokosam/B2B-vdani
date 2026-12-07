# ADR-0027: Product image caching and demo photos

- **Status:** Accepted (requested by the product owner, 2026-12-07)
- **Date:** 2026-12-07
- **Refines:** ADR-0016 (product images in a private bucket)

## Context
The product owner asked for:
- photos for the demo products, compressed with Squoosh into a current
  format (AVIF or WebP);
- each image downloaded only once, so the Supabase plan's bandwidth is not
  spent again and again.

Product images live in a private bucket. `/imagenes/productos/[id]` serves
them after checking the session, as ADR-0016 decided. Before this change
the route sent `private, max-age=3600`: after an hour, every view
downloaded the file from Supabase again (storage egress).

## Decision
1. **Images are immutable under their id.**
   - An upload always creates a new id and a new random storage key; no
     use case rewrites an image.
   - So the id is a strong ETag (`imageEtag`).
   - The route answers `Cache-Control: private, max-age=31536000, immutable`.
   - Effect: each browser downloads each image once, and navigation and
     reloads use its copy. Measured with the demo catalogue: 513 KB the
     first time, 0 bytes on later visits.
2. **Revalidation costs no storage bandwidth.** A request with a matching
   `If-None-Match` still checks the session and that the image exists
   (RLS). It then gets `304` without the file being downloaded from the
   bucket.
3. **Still private.** `private` keeps shared caches and CDNs out: the
   images stay behind the session check.
4. **Demo photos:**
   - one per demo product, in `scripts/demo-images/*.webp`;
   - sources: Wikimedia Commons, under the licences in `CREDITS.md`;
   - preparation: centre-cropped square, 640 × 640, WebP quality 72;
   - tool: the Squoosh codecs (MozJPEG decode, Squoosh Lanczos3 resize,
     libwebp encode) through jSquash, because `@squoosh/cli` no longer runs
     on current Node. It was a one-off run outside the project, so no new
     dependency;
   - result: about 3 MB of JPEG became about 0.5 MB in total;
   - loading: `pnpm demo:seed` adds them, and `pnpm demo:seed --images-only
     [--staging]` adds them to an existing demo whose products have no
     photo.
5. **WebP, not AVIF.** The buckets (local, staging, production) accept JPEG,
   PNG and WebP. AVIF would need a change to the hosted buckets'
   allowed types and to the upload validation, for about 20–30 % less
   size. WebP works in every current browser.

## Consequences
- **Bandwidth:** each image leaves the bucket once per browser (plus a
  later visit after clearing the browser cache), not once per view.
- **Admin uploads** are stored as uploaded (JPEG, PNG or WebP up to 4 MB).
  They are not converted, so a large photo costs more on each first view.
  Converting on upload is listed in PENDINGS.md.
- **Shared server cache:** the first view on each device still downloads
  from the bucket. A shared server cache (`'use cache: remote'`) could
  remove that too; it is listed in PENDINGS.md as an option, with its cost
  and size limits to check.
