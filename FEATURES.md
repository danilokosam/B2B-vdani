# Features

Statuses: NOT STARTED · IN PROGRESS · COMPLETED · BLOCKED

## Foundation (Milestone 0)

| Feature | Status | Acceptance criteria | Tests |
|---|---|---|---|
| Architecture boundaries | COMPLETED | Domain/kernel import no packages; routes cannot reach infrastructure; modules only via `index.ts`; unknown files rejected | `tests/architecture/boundaries.test.ts` |
| Environment validation | COMPLETED | Required vars validated with names-only errors; production requires https; client env only `NEXT_PUBLIC_*` | `src/shared/config/env.schema.test.ts` |
| Money (integer cents) | COMPLETED | Exact parse ("12,34"), add/sub, × quantity and × rate with half-up rounding | `src/shared/kernel/money.test.ts`, `rounding.test.ts` |
| Quantity + per-format rules | COMPLETED | Thousandths; per-format unit, decimals, minimum, increment; stable error codes | `quantity.test.ts`, `quantity-rule.test.ts` |
| VAT calculation | COMPLETED | Per-product rate (bp); per-line net; VAT rounded per rate group; breakdown | `src/shared/kernel/vat.test.ts` |
| RLS user context | COMPLETED | Transaction-scoped role+claims; isolation; no pool leak; deny-by-default writes | `tests/integration/db/rls-context.int.test.ts` |
| Spanish app shell | COMPLETED | `lang="es"`, title, no `x-powered-by` | `tests/e2e/smoke.spec.ts` |

## Visual design and in-app guidance (between M4 and M5, ADR-0021)
| Feature | Status | Acceptance criteria (summary) |
|---|---|---|
| Palette and typeface | COMPLETED | Warm "obrador" palette with separate status colours (success, warning, info), WCAG AA text contrast; Figtree via `next/font` |
| Help on every screen | COMPLETED | Title, one-sentence summary and "?" tips from `PAGE_HELP` on every page (unit test checks coverage and length); section descriptions |
| Page manuals (order screens) | COMPLETED | «Manual» on «Mis pedidos» and «Pedidos» (and each order): every part, button and status explained, with screenshots and frequent questions; opens in a window (contents, light/dark, phone) and downloads as a PDF; the administration manual is for admins only (ADR-0034) | `src/shared/ui/lib/manual.test.ts`, `src/app/_components/page-manuals.test.ts` (routes, PDF-safe text, screenshots at their size, «names» exist in the code, PDF renders), `tests/e2e/manual.spec.ts` |
| Guided tours on every signed-in screen | COMPLETED | 24 screens (17 admin with Estadísticas, 7 customer); started on the first visit and from «Ver recorrido»; steps skip what is not on screen; Spanish, light/dark, Esc; «i» on each product column explains the term (ADR-0029, ADR-0030) | `src/shared/ui/lib/tour.test.ts`, `src/app/_components/page-tours.test.ts` (coverage, targets exist, plain text), `tests/e2e/tour.spec.ts` |
| Help popover | COMPLETED | Opens on hover (mouse) and on tap (phone); keyboard accessible; announced as "Ayuda: …" |
| Home screens | COMPLETED | Admin home `/admin/inicio` (working day in four steps, one card per section; admins land here after sign-in); section cards on the active customer's `/cuenta` |
| Main menu and header | COMPLETED | One-row header aligned with the content; full menu from 1280 px, "Menú" side panel with section explanations below; account button (initials) with sign-out; no horizontal overflow from 375 px |
| Demo data (`pnpm demo:seed`, local only) | COMPLETED | Invented, coherent business through the app's use cases: catalog, three price lists, routes, customers in every status, six weeks of orders and delivery notes, this week's pending orders; refuses non-local databases |
| Landing page (`/`) | COMPLETED | Hero with both calls to action and an animated example order (labelled «Ejemplo»); who it is for; «Cómo funciona»; only real features; behind the scenes; closing call to action; CSS-only animations, none under reduced motion; no sideways scroll at 375 px; light and dark (ADR-0032) | `tests/e2e/landing.spec.ts`, `tests/e2e/smoke.spec.ts`, `tests/e2e/guidance.spec.ts` |
| Order statistics (`/admin/estadisticas`) and home figures | COMPLETED | Admin only; net ordered amount (sin IVA) of non-cancelled orders by ISO week of delivery date; 4/12/26/52 weeks; current week marked «en curso»; orders for later weeks shown apart, never added; top 10 formats (quantity in its own unit) and customers; active customers 30+ days without orders; «Cómo se calculan estas cifras» always visible and a description on every block; home: to confirm, for today, this week vs the whole last week; HTML/CSS bars, no new dependency (ADR-0031) | `src/modules/orders/domain/statistics.test.ts`, `application/statistics.test.ts`, `presentation/admin/statistics/bar-scale.test.ts`, `tests/integration/orders/order-statistics.int.test.ts`, `tests/e2e/admin-operations.spec.ts` |
| User manual (per screen, view and download as PDF) | NOT STARTED | Will reuse `PAGE_HELP`; planned later |

## Module A — Authentication and customer management (M1)
| Feature | Status | Acceptance criteria (summary) |
|---|---|---|
| B2B registration form (`/registro`) | COMPLETED | Creates customer `PENDING_APPROVAL` + login; validated CIF/NIF/NIE, contact, billing and optional delivery address; duplicate email / tax id rejected; Spanish field errors |
| Sign in / sign out (`/acceso`) | COMPLETED | Generic error for wrong credentials; disabled users get no session; admins land on `/admin/clientes`, customers on `/cuenta` |
| Customer status page (`/cuenta`) | COMPLETED | Pending, active, rejected (with reason) and deactivated messages |
| Admin approve / reject | COMPLETED | Approval requires price list; rejection requires reason (≤ 500); who/when recorded; concurrent change detected |
| Activate / deactivate | COMPLETED | ACTIVE ↔ DEACTIVATED; deactivated customers only see the status page |
| Customer profile (`/cuenta/perfil`) | COMPLETED | Contact person, phone, delivery address editable (PENDING/ACTIVE); business data read-only; enforced by use case and DB trigger |
| Admin customer list/edit (`/admin/clientes`) | COMPLETED | Status filter, search (name, tax id, contact, email), pagination; «Qué significa cada estado» panel explaining the four statuses, each linking to the filtered list; detail, edit, price list, internal notes. Order history: M3+ |
| Roles & RLS | COMPLETED | Policies on all M1 tables; cross-customer isolation, protected columns, admin and anon tests |
| First admin (`pnpm admin:create`) | COMPLETED | Creates an ACTIVE admin through the same use case |

## Module B — Catalog (M2)
| Feature | Status | Acceptance criteria (summary) |
|---|---|---|
| Admin products (`/admin/productos`) | COMPLETED | Create/edit (SKU unique and uppercased, name, description, VAT 0/4/10/21 %, availability); search by name/SKU; active/archived filter; pagination; archive/restore |
| Product formats | COMPLETED | Name, unit, decimals, minimum, increment, availability, order; rule invariants explained in Spanish; archive/restore; not on archived products; each format is a card with unit icon, status, minimum/increment/weight at a glance and a visible «Editar»; the form groups its fields with explanations |
| Product images | COMPLETED | JPEG/PNG/WebP by signature, ≤ 4 MB, ≤ 8 per product, alt text, delete; private bucket served by `/imagenes/productos/[id]` to admins and active customers only; each browser downloads an image once (immutable cache + ETag/304, ADR-0027); demo products have WebP photos |
| Customer catalog (`/catalogo`, `/catalogo/[id]`) | COMPLETED | Active customers only; search by name/SKU; own prices; unavailable items labelled; archived and unpriced formats hidden; photos |
| Roles & RLS | COMPLETED | Customers read only the non-archived catalog while ACTIVE; writes admin-only; anon nothing |

## Module C — Pricing (M2)
| Feature | Status | Acceptance criteria (summary) |
|---|---|---|
| Price lists (`/admin/tarifas`) | COMPLETED | Create/rename (unique name, case-insensitive), description, assigned customer count, archive (refused while in use) / restore |
| Prices per format | COMPLETED | One grid per list, saved in one transaction; > 0, ≤ 2 decimals, comma or dot; empty removes; only edited fields applied; errors per field |
| Assignment to customers | COMPLETED | On approval and in customer edit (M1) |
| Server-side resolution | COMPLETED | Customer's list resolved in the database (only while ACTIVE); net price, VAT rate and VAT-inclusive price shown; RLS limits customers to their own list |

## Module D — Cart and ordering (M3)
| Feature | Status | Acceptance criteria (summary) |
|---|---|---|
| Cart (`/carrito`, add from `/catalogo`) | COMPLETED | Active customers only; stored per customer; no prices stored; quantities validated by the format rule (minimum, increment, decimals); add sums, update replaces, remove; ≤ 200 lines; lines no longer orderable flagged |
| Delivery-date policy | COMPLETED | Weekdays, cutoff, lead days, horizon and blackout dates from configuration, in the business time zone; server offers and re-validates the date |
| Delivery settings (`/admin/ajustes`) | COMPLETED | Admin edits weekdays, cutoff, lead days, horizon, minimum order (net); adds/removes blackout dates; invented starting values |
| Order placement | COMPLETED | One transaction: cart version check (double submission), number `PED-YYYY-NNNNNN`, snapshots (customer, address, items, prices, VAT), totals per ADR-0007, history, cart emptied; minimum order; client prices ignored |
| Order history (`/pedidos`, `/pedidos/[id]`) | COMPLETED | Own orders only (another customer gets 404); items, VAT breakdown, totals, delivery data, status history |
| Repeat order | COMPLETED | Adds items to the cart with current prices; skips and reports items no longer orderable |
| Customer cancellation | COMPLETED | Only while PENDING; optional reason; history row; concurrent change detected |
| Status transitions (ADR-0010) | COMPLETED | Transition table and admin use case tested; admin UI at `/admin/pedidos/[id]` (M4) |
| Admin: customer's orders | COMPLETED | Read-only list on `/admin/clientes/[id]` |

## Module E — Order administration (M4)
| Feature | Status | Acceptance criteria (summary) |
|---|---|---|
| Order dashboard (`/admin/pedidos`) | COMPLETED | Filters: order number or customer, status, delivery date, route (customer's current route); 25 per page; latest delivery date first |
| Order detail (`/admin/pedidos/[id]`) | COMPLETED | Snapshot data, customer's current route, items, totals, status history, delivery notes |
| Status changes | COMPLETED | Only the transitions allowed to an admin (ADR-0010); cancelling needs a reason; concurrent change detected; history row |

## Module F — Daily preparation consolidation (M4)
| Feature | Status | Acceptance criteria (summary) |
|---|---|---|
| Preparation sheet (`/admin/preparacion`) | COMPLETED | Totals per product format for a delivery date (never across formats or units); CONFIRMED, PREPARING, READY_FOR_DELIVERY by default, PENDING optional; order count and drill-down per format; «Descargar CSV» disabled with a reason when there is nothing to prepare; «Ver» disabled while the day shown is empty, until another date or option is chosen (also on the delivery sheet) |
| «Limpiar filtros» on every filtered list | COMPLETED | Orders, customers, products, e-mails, preparation, delivery sheet, catalogue; shown only when a filter is on; a plain link to the list without parameters | `tests/e2e/filters.spec.ts`, `src/shared/ui/lib/filters.test.ts` |
| CSV export | COMPLETED | Same data and filters; UTF-8 BOM, `;`, decimal comma; formula injection guarded |

## Module G — Delivery notes (M4)
| Feature | Status | Acceptance criteria (summary) |
|---|---|---|
| Draft from an order | COMPLETED | Order PREPARING, READY_FOR_DELIVERY, IN_DELIVERY or DELIVERED; lines copied from the order snapshot; one active note per order |
| Delivered quantity and actual weight per line | COMPLETED | Delivered ≥ 0 with the format's decimals; actual weight optional, kg with 3 decimals, only with a nominal weight; order and nominal weight never overwritten (ADR-0019 §2); observations |
| Issue | COMPLETED | Valued or non-valued per note (company default); number `ALB-YYYY-NNNNNN`; full snapshot; blocked while company data is incomplete; immutable in the database |
| Void and reissue | COMPLETED | Reason required; voided note kept; a new draft can be created |
| PDF (`/admin/albaranes/[id]/pdf`) | COMPLETED | Rendered on demand from the snapshot; "no válido como factura"; ANULADO on voided notes; signature box; admins only |
| Valued notes | COMPLETED | Unit price and VAT rate per line, without line amounts or totals (ADR-0020 §7) |
| Company data (`/admin/ajustes`) | COMPLETED | Legal and commercial name, CIF/NIF, fiscal address, phone, email, logo (PNG/JPEG), optional Registro Mercantil, RGSEAA and legal text; price display; default valued; grouped in icon cards (fiscal data with complete/required status, contact and registries, delivery note and prices, logo) |
| Nominal weight per product format | COMPLETED | Optional, UNIT/PACKAGE/BOX only; shown in the catalog; snapshotted on new orders |
| Price display mode | COMPLETED | Net + VAT (default) or VAT-inclusive in catalog, cart and orders; presentation only |
| Valued line amount: ordered quantity, delivered quantity or actual weight | PENDING CONFIRMATION (ADR-0019 §3) |  |
| Customers viewing their delivery notes | PENDING CONFIRMATION (question 4) |  |

## Module H — Delivery routes (M4)
| Feature | Status | Acceptance criteria (summary) |
|---|---|---|
| Routes (`/admin/rutas`) | COMPLETED | Create, rename (unique, case-insensitive), describe, activate/deactivate; customer count |
| Customer's route | COMPLETED | One active route per customer, set on `/admin/clientes/[id]` |
| Route sheet (`/admin/reparto`) | COMPLETED | A delivery date's orders grouped by route, customers without route last |

## Module J — Environments (M5)
| Feature | Status | Notes |
|---|---|---|
| Staging and production with separate Supabase projects and env variables; staging with fictitious data and the demo profile; no production data in tests (ADR-0018 §4) | COMPLETED | OPERATIONS.md. E2E refuse non-local databases |
| Health check (`GET /salud`) and smoke checks after each staging deployment | COMPLETED | GET only; `pnpm smoke <url>`; workflow on each push to `staging`, after its deployment (ADR-0033) |
| Security headers | COMPLETED | CSP (framing, plugins, base, forms), HSTS, nosniff, Referrer-Policy, Permissions-Policy. Script CSP pending |
| Light and dark themes with a theme button (Sistema / Claro / Oscuro) | COMPLETED | Indigo on warm neutrals; blue-slate dark mode; contrast AA tested (ADR-0026) |
| Side menu grouped by use, slim header, cards that open from anywhere on the card, admin home with the day's steps | COMPLETED | Responsive: panel below 1024 px, icon column that widens on hover, open from 1280 px (ADR-0025) |
| Loading skeletons that keep the header, and soft page transitions | COMPLETED | One skeleton per kind of page (list, cards, detail, form); React view transitions; off under reduced motion (ADR-0024) |
| Password reset, e-mail verification, abuse protection | NOT STARTED | Need decisions / a domain: PENDINGS.md §3 |

## Not planned unless confirmed
| Recargo de equivalencia (opt-in per customer, rates as data) | PENDING CONFIRMATION (ADR-0018 §2) |
|---|---|
| Per-format valuation basis (only if the basis varies by product) | PENDING CONFIRMATION (ADR-0019 §3) |
| Weight tolerance | NOT PLANNED until requested (ADR-0019) |
| Customer-specific price presentation or valued default | NOT PLANNED until requested (ADR-0019) |

## Module I — Notifications (M5)
| Feature | Status | Notes |
|---|---|---|
| E-mails to the customer (ADR-0022 §1) | COMPLETED | Registration received; account approved / rejected (with reason); order received; confirmed, cancelled by the office (with reason), out for delivery. None for the customer's own cancellation or internal steps |
| E-mails to the office | COMPLETED | New account request and new order, to the company e-mail in `/admin/ajustes`; logged as not sent when that e-mail is missing |
| Sending (ADR-0011) | COMPLETED | Resend over HTTP (no SDK), after commit; a failure never fails the order or the account. Without `RESEND_API_KEY` + `EMAIL_FROM` nothing is sent and entries are logged as not sent. `EMAIL_REDIRECT_TO` (staging only) sends everything to one test address |
| E-mail log (`/admin/correos`) | COMPLETED | History with status filter, plain explanation of each failure, «Reintentar» for failed e-mails; warning on the admin home when e-mails failed |
