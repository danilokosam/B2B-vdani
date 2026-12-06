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

## Module A — Authentication and customer management (M1)
| Feature | Status | Acceptance criteria (summary) |
|---|---|---|
| B2B registration form (`/registro`) | COMPLETED | Creates customer `PENDING_APPROVAL` + login; validated CIF/NIF/NIE, contact, billing and optional delivery address; duplicate email / tax id rejected; Spanish field errors |
| Sign in / sign out (`/acceso`) | COMPLETED | Generic error for wrong credentials; disabled users get no session; admins land on `/admin/clientes`, customers on `/cuenta` |
| Customer status page (`/cuenta`) | COMPLETED | Pending, active, rejected (with reason) and deactivated messages |
| Admin approve / reject | COMPLETED | Approval requires price list; rejection requires reason (≤ 500); who/when recorded; concurrent change detected |
| Activate / deactivate | COMPLETED | ACTIVE ↔ DEACTIVATED; deactivated customers only see the status page |
| Customer profile (`/cuenta/perfil`) | COMPLETED | Contact person, phone, delivery address editable (PENDING/ACTIVE); business data read-only; enforced by use case and DB trigger |
| Admin customer list/edit (`/admin/clientes`) | COMPLETED | Status filter, search (name, tax id, contact, email), pagination; detail, edit, price list, internal notes. Order history: M3+ |
| Roles & RLS | COMPLETED | Policies on all M1 tables; cross-customer isolation, protected columns, admin and anon tests |
| First admin (`pnpm admin:create`) | COMPLETED | Creates an ACTIVE admin through the same use case |

## Module B — Catalog (M2)
| Feature | Status | Acceptance criteria (summary) |
|---|---|---|
| Admin products (`/admin/productos`) | COMPLETED | Create/edit (SKU unique and uppercased, name, description, VAT 0/4/10/21 %, availability); search by name/SKU; active/archived filter; pagination; archive/restore |
| Product formats | COMPLETED | Name, unit, decimals, minimum, increment, availability, order; rule invariants explained in Spanish; archive/restore; not on archived products |
| Product images | COMPLETED | JPEG/PNG/WebP by signature, ≤ 4 MB, ≤ 8 per product, alt text, delete; private bucket served by `/imagenes/productos/[id]` to admins and active customers only |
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
| Status transitions (ADR-0010) | COMPLETED (use case) | Transition table and admin use case tested; admin UI in M4 |
| Admin: customer's orders | COMPLETED | Read-only list on `/admin/clientes/[id]` |

## Module E — Order administration (M4)
| Dashboard + filters · order detail · status updates · status history | NOT STARTED |
|---|---|

## Module F — Daily preparation consolidation (M4)
| Totals by product format for a delivery date · configurable statuses (PENDING optional) · order count · drill-down | NOT STARTED |
|---|---|

## Module G — Delivery notes (M4)
| Draft with delivered quantities · issue immutable PDF · valued / non-valued · unique number · void & reissue | NOT STARTED |
|---|---|
| Company data (`company_settings` at `/admin/ajustes`): legal and commercial name, CIF/NIF, fiscal address, phone, email, logo, optional Registro Mercantil, RGSEAA and legal text; snapshotted on issue; issuing blocked while incomplete (ADR-0019 §5) | NOT STARTED |
| Valued / non-valued chosen per note at issue, defaulting from company settings; issued notes immutable; void with reason and reissue (ADR-0019 §6) | NOT STARTED |
| Requested quantity, delivered quantity and actual weight per line, independent; order and nominal weight never overwritten (ADR-0019 §2) | NOT STARTED |
| Nominal weight per product format (optional, non-kg units), snapshotted on new orders (ADR-0019 §2) | NOT STARTED |
| Price display mode (company setting, default net + VAT separately; presentation only) (ADR-0019 §4) | NOT STARTED |
| Valued line amount: ordered quantity, delivered quantity or actual weight | PENDING CONFIRMATION (ADR-0019 §3) |

## Module H — Delivery routes (M4)
| Routes · customers per route · orders grouped by delivery date and route | NOT STARTED |
|---|---|

## Module J — Environments (M5)
| Staging and production with separate Supabase projects and env variables; staging with fictitious data and the demo profile; no production data in tests (ADR-0018 §4) | NOT STARTED |
|---|---|

## Not planned unless confirmed
| Recargo de equivalencia (opt-in per customer, rates as data) | PENDING CONFIRMATION (ADR-0018 §2) |
|---|---|
| Per-format valuation basis (only if the basis varies by product) | PENDING CONFIRMATION (ADR-0019 §3) |
| Weight tolerance | NOT PLANNED until requested (ADR-0019) |
| Customer-specific price presentation or valued default | NOT PLANNED until requested (ADR-0019) |

## Module I — Notifications (M5)
| Registration received · account approved · order confirmation · status updated · delivery notifications | NOT STARTED |
|---|---|
