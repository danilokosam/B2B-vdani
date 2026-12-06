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
| Products CRUD + archive · formats with quantity rules · availability · images · descriptions | NOT STARTED |
|---|---|

## Module C — Pricing (M2)
| Price lists · prices per product format · assignment to customers · server-side resolution | NOT STARTED |
|---|---|

## Module D — Cart and ordering (M3)
| Cart · delivery-date policy · transactional order creation · history · repeat last order · customer cancel while PENDING | NOT STARTED |
|---|---|

## Module E — Order administration (M4)
| Dashboard + filters · order detail · status updates · status history | NOT STARTED |
|---|---|

## Module F — Daily preparation consolidation (M4)
| Totals by product format for a delivery date · configurable statuses (PENDING optional) · order count · drill-down | NOT STARTED |
|---|---|

## Module G — Delivery notes (M4)
| Draft with delivered quantities · issue immutable PDF · valued / non-valued · unique number · void & reissue | NOT STARTED |
|---|---|

## Module H — Delivery routes (M4)
| Routes · customers per route · orders grouped by delivery date and route | NOT STARTED |
|---|---|

## Module I — Notifications (M5)
| Registration received · account approved · order confirmation · status updated · delivery notifications | NOT STARTED |
|---|---|
