# MILESTONE.md — Current milestone

Previous milestones: [Milestone 0](docs/milestones/milestone-0.md) ·
[Milestone 1](docs/milestones/milestone-1.md) (both approved 2026-12-06).

## Milestone 2 — Catalog and pricing

**Status:** ✅ COMPLETED — awaiting product-owner review (started and finished 2026-12-06).

### Objectives
Administrators maintain the product catalog (products, sellable formats with
their quantity rules, VAT, availability, images) and price lists with a net
price per format. Approved customers browse the catalog with **their own
prices**, resolved on the server.

### Scope
In:
- `catalog` module: products (SKU, name, description, VAT rate, availability,
  archive) and product formats (name, unit, decimals, minimum, increment,
  availability, order, archive).
- Product images in Supabase Storage behind a `FileStorage` port.
- `pricing` module: price-list management (create, edit, archive) and a net
  price per product format per list.
- Server-side price resolution for the current customer.
- Customer catalog: list with search, and product detail.
- RLS for every new table, with integration tests.
- E2E journey: the admin creates a product, format and price, then the
  customer sees their price.

Out (later milestones):
- Cart and ordering (M3).
- Volume discounts and negotiated prices (excluded from the MVP).
- Product categories (not in the specification; can be proposed later).
- Image resizing pipeline (Next.js image optimization is enough).
- CSV import of products and prices.

### Decisions for this milestone ([ADR-0016](docs/architecture/ADR/ADR-0016-catalog-pricing-and-images.md))
1. **Module ownership.**
   - `catalog` owns `products`, `product_formats` and `product_images`.
   - `pricing` owns `price_lists` and `price_list_items`.
   - The customer catalog is a catalog use case. It gets prices through a
     `CustomerPriceSource` port that pricing implements, wired in the
     container. That costs two queries per page, never N+1.
2. **Price display (provisional; open question 1).**
   - The catalog shows the **net price** ("sin IVA") with the VAT rate, plus
     the price including VAT as information.
   - Stored prices are always net (ADR-0007). Order totals (M3) round per VAT
     group.
3. **Images.**
   - Stored in a **private** Storage bucket (`product-images`).
   - Only the server uploads them, through an admin use case and the secret
     key.
   - They are served by our own route (`/imagenes/productos/[imageId]`), which
     authorizes admins and active customers. No Supabase URL reaches the
     browser.
   - Accepted types are JPEG, PNG and WebP, checked by file signature, not
     just by extension. Limits are 4 MB per image (under Vercel's 4.5 MB request limit) and 8 images per product.
     No new dependencies.
4. **Archive instead of delete** for products, formats and price lists, so
   orders keep their references.
   - Archived items are hidden from customers and can be restored.
   - A price list cannot be archived while customers are assigned to it
     (`PRICE_LIST_IN_USE`).
5. **Availability.**
   - A product or format marked unavailable is still shown to customers,
     labelled "No disponible". It cannot be ordered (M3).
   - A format without a price in the customer's list is **not shown** to that
     customer. A product with no visible format is not shown either.
6. **VAT** is chosen per product from the Spanish rates 0 %, 4 %, 10 % and
   21 %. The domain accepts any 0–10000 basis points.
7. **Prices.**
   - Entered in euros with a comma or a dot, at most 2 decimals, and greater
     than zero.
   - An empty price removes the format from that list.
   - A list's prices are edited on one page and saved in one transaction.
   - Only fields the admin edited are applied (the form sends the values it
     was rendered with), so concurrent edits of different prices are kept.
8. **SKU** is unique and normalized to uppercase. It allows letters, digits,
   `-`, `_` and `.`.

### Tasks and acceptance criteria

| # | Task | Acceptance criteria | Status |
|---|---|---|---|
| 1 | Catalog domain | Product and format invariants; SKU normalization; quantity rule via `createQuantityRule`; archive/restore; availability | ✅ |
| 2 | Catalog use cases | Admin create/edit/archive products and formats; admin-only (`ADMIN_ROLE_REQUIRED`); duplicate SKU → `SKU_ALREADY_EXISTS` | ✅ |
| 3 | Product images | Upload (type by signature, ≤ 4 MB, ≤ 8 per product), delete, alt text; served only to admins and active customers | ✅ |
| 4 | Pricing domain + use cases | Price lists create/edit/archive (`PRICE_LIST_IN_USE`); set/remove prices per format; prices > 0, 2 decimals | ✅ |
| 5 | Price resolution | Prices for the current customer's list, server-side, for many formats in one query | ✅ |
| 6 | Customer catalog | Active customers only; available + unavailable (labelled); hides archived and unpriced formats; search by name/SKU | ✅ |
| 7 | Schema + migrations | `products`, `product_formats`, `product_images`, `price_list_items`; checks mirroring the domain invariants | ✅ |
| 8 | RLS + tests | Customers read only non-archived catalog and only their list's prices; non-active customers read nothing; writes admin-only; anon nothing | ✅ |
| 9 | Admin UI (Spanish, mobile-first) | `/admin/productos` (list, search, archived filter), product detail with formats and images, `/admin/tarifas` with price editing | ✅ |
| 10 | Customer UI | `/catalogo`, `/catalogo/[id]`, with net price, VAT rate, price incl. VAT and unit/format rules | ✅ |
| 11 | E2E | Admin creates product + format + price; active customer sees it with their price; pending customer cannot open the catalog | ✅ |
| 12 | CI | Storage service started for integration and E2E | ✅ |
| 13 | Docs | ADR-0016, DATABASE, SECURITY, ARCHITECTURE, FEATURES, TESTING, README, CLAUDE.md, MILESTONE updated | ✅ |

### Results (local, 2026-12-06)
- `pnpm check`: typecheck ✓, lint ✓ (0 warnings), **278 unit/architecture
  tests passed**, production build ✓.
- `pnpm test:integration`: **55 passed** (incl. catalog/pricing RLS,
  repositories and the Storage adapter). The RLS tests were mutation-checked:
  weakening the policies made 4 of them fail.
- `pnpm test:e2e`: **26 passed** (mobile + desktop Chromium), incl. the M2
  journey: admin creates product, format (with a rule error explained), photo
  and price (with a price error explained); a pending customer cannot open the
  catalog; an approved customer sees the price, VAT-inclusive price, rule and
  photo; the image route refuses anonymous users.

### Open questions (from [Milestone 0](docs/milestones/milestone-0.md), still open)
1. Are B2B prices communicated with or without VAT? M2 shows net + VAT rate +
   VAT-inclusive price (provisional, presentation only).
2. Delivery weekdays, order cutoff time, minimum order, holidays (needed in M3).
3. Catch-weight: should totals follow delivered weight? (ADR-0009)
4. Does any customer require *recargo de equivalencia*?
5. Supplier data for delivery notes (legal name, CIF, address, logo).
6. Should we set up a staging Supabase/Vercel environment before M5?

### Definition of Done
- [x] Tests written first; unit, integration, E2E green locally
- [x] Green in CI (pull request #3: quality, integration, e2e)
- [x] `pnpm check` green; **all affected `.md` documents updated**
- [x] PR #3 merged with all checks green
- [ ] Product-owner review and explicit approval before Milestone 3
