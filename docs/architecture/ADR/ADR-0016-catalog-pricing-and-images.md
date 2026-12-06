# ADR-0016: Catalog and pricing ownership, price display and private product images

- **Status:** Accepted
- **Date:** 2026-12-06
- **Refines:** ADR-0001 (module boundaries), ADR-0007 (money and VAT), ADR-0008 (quantities and formats), ADR-0015 (cross-module foreign keys)

## Context
Milestone 2 adds the product catalog and customer-specific prices. Several
points needed a decision:
- which module owns which tables;
- how the customer catalog gets prices without crossing module internals;
- how prices are displayed while open question 1 (net vs. VAT-inclusive) is
  pending;
- where product images live and who may see them;
- what happens to products, formats and lists that are no longer sold.

## Decision
1. **Module ownership.**
   - `catalog` owns `products`, `product_formats` and `product_images`.
   - `pricing` owns `price_lists` and `price_list_items`.
   - The customer catalog is a catalog use case. It gets prices through the
     `CustomerPriceSource` port, which pricing implements
     (`netPricesForCurrentCustomer`).
   - The price grid gets the sellable formats through `PriceableFormatSource`,
     which catalog implements.
   - Archiving a price list asks customers through `PriceListUsage`
     (`countByPriceList`).
   - All three are wired in the composition root. A catalog page costs a
     fixed number of queries (no N+1).
2. **Price resolution on the server only.** The customer's list is read from
   the database (`app.current_price_list_id()`, only while the customer is
   ACTIVE). Prices are never accepted from the browser.
3. **Price display (provisional, open question 1).**
   - The catalog shows the **net price** ("+ IVA"), the VAT rate and the
     VAT-inclusive price as information.
   - The gross price is `net + round_half_up(net × rate)` per unit
     (`grossUnitPrice`); order totals (M3) keep rounding per VAT group
     (ADR-0007).
4. **Images in a private bucket.**
   - Bucket `product-images`, `public: false`, 4 MiB, JPEG/PNG/WebP.
   - Only the server uploads, through an admin use case and the secret key
     (`SupabaseFileStorage` behind `FileStorage`).
   - The type is detected from the file signature, never from the name or the
     browser's MIME type. Limits: 4 MB per image (under Vercel's 4.5 MB request
     limit; `serverActions.bodySizeLimit = "4.4mb"`) and 8 per product.
   - Images are served by our route `/imagenes/productos/[imageId]`, which
     authorizes admins and active customers, answers 401 to anonymous users
     and 404 otherwise, and sends `Cache-Control: private`, `nosniff` and a
     restrictive CSP. No Storage URL reaches the browser.
   - `next/image` is used with `unoptimized`, because the optimizer fetches
     without the user's cookies.
   - Upload writes the object first and the row second; if the row fails, the
     object is removed. Delete removes the row first and the object
     best-effort (an orphan object is invisible).
5. **Archive instead of delete** for products, formats and price lists, so
   future orders keep valid references. Archived items are hidden from
   customers and can be restored. A list assigned to customers cannot be
   archived (`PRICE_LIST_IN_USE`).
6. **Availability.** Unavailable products and formats are still shown,
   labelled "No disponible", and are not orderable (`orderable: false`). A
   format without a price in the customer's list is hidden; a product with no
   visible format is hidden.
7. **Price editing.** All prices of one list are edited on one page and saved
   in one transaction. Each value must be > 0 with at most 2 decimals; an empty
   value removes the price. The form sends the values it was rendered with
   (`original.*`) and only edited fields are applied, so two administrators
   editing different prices of the same list never overwrite each other.
8. **SKU** is unique, normalized to uppercase and matches
   `^[A-Z0-9][A-Z0-9._-]{0,39}$` (domain and database check).
9. **VAT options** in the UI are the Spanish rates 0 %, 4 %, 10 % and 21 %;
   the domain and the database accept 0–10000 basis points.

## Alternatives considered
- **Public bucket with direct URLs:** simpler and cacheable by a CDN, but
  anyone with the URL would see the catalog, which the specification keeps
  private.
- **Signed Storage URLs:** they expose the Storage host and expire, which
  breaks browser caching and complicates rendering.
- **Pricing owning the customer catalog:** would make pricing depend on
  catalog internals for product data; the catalog is the natural owner of the
  browsing experience.
- **Hard delete:** would break the references orders will hold from M3.

## Consequences
- Every image request runs through a Next.js function (auth + Storage
  download). Acceptable for the catalog size; revisit with a resizing
  pipeline or a CDN if needed.
- CI must start the Storage service for integration and E2E tests.
- The price display can switch to VAT-inclusive later without data changes.

## Future considerations
- Product categories and CSV import (not in the MVP specification).
- Image resizing/thumbnails.
- Final answer to open question 1 (price display mode in `company_settings`).
