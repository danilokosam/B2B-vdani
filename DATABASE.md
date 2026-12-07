# Database

PostgreSQL (Supabase) accessed through Drizzle ORM. Decisions: ADR-0002 (ORM and
migrations), ADR-0004 (RLS), ADR-0007 (money/VAT), ADR-0008 (quantities),
ADR-0009 (snapshots), ADR-0010 (order lifecycle), ADR-0013 (configuration).

> **Status:** Milestone 1–4 tables exist (identity, customers, catalog,
> pricing, ordering, operations and delivery, company settings); later
> sections are the target model for coming milestones. Each
> milestone creates its tables in migrations. Changes to this design must be
> reflected here (and in an ADR when significant).

## 1. Conventions

- Table names: `snake_case`, plural. Primary keys: `id uuid default gen_random_uuid()`.
- Timestamps: `created_at`, `updated_at` as `timestamptz`; business dates
  (delivery date) as `date` interpreted in `BUSINESS_TIMEZONE`.
- Money: `bigint` cents, suffix `_cents`. VAT: `integer` basis points, suffix `_bp`.
- Quantities: `integer` thousandths, suffix `_milli`.
- Enums: Postgres enums for closed sets (roles, statuses, units).
- Reference data is **archived** (`archived_at`), never deleted, when referenced
  by history. FKs to history use `ON DELETE RESTRICT`.
- Every table: RLS enabled, no privileges for `anon`, minimum privileges for
  `authenticated`, explicit policies.

## 2. Entities and relationships

```mermaid
erDiagram
  AUTH_USERS ||--|| APP_USERS : "is"
  APP_USERS ||--o| CUSTOMER_USERS : "belongs to"
  CUSTOMERS ||--|{ CUSTOMER_USERS : "has logins"
  CUSTOMERS ||--o{ CUSTOMER_DELIVERY_ADDRESSES : has
  PRICE_LISTS ||--o{ CUSTOMERS : "assigned to"
  PRICE_LISTS ||--o{ PRICE_LIST_ITEMS : contains
  PRODUCTS ||--|{ PRODUCT_FORMATS : "sold as"
  PRODUCTS ||--o{ PRODUCT_IMAGES : has
  PRODUCT_FORMATS ||--o{ PRICE_LIST_ITEMS : priced
  CUSTOMERS ||--o| CARTS : has
  CARTS ||--o{ CART_ITEMS : contains
  CUSTOMERS ||--o{ ORDERS : places
  ORDERS ||--|{ ORDER_ITEMS : contains
  ORDERS ||--|{ ORDER_STATUS_HISTORY : "audited by"
  PRODUCT_FORMATS ||--o{ ORDER_ITEMS : "snapshot of"
  DELIVERY_ROUTES ||--o{ DELIVERY_ROUTE_CUSTOMERS : serves
  CUSTOMERS ||--o| DELIVERY_ROUTE_CUSTOMERS : "assigned"
  ORDERS ||--o{ DELIVERY_NOTES : documented
  DELIVERY_NOTES ||--|{ DELIVERY_NOTE_LINES : contains
  ORDER_ITEMS ||--o{ DELIVERY_NOTE_LINES : "delivered as"
```

### Identity and customers (Milestone 1 — implemented)

Migrations: `20261206102037_identity_customers_pricing.sql` (generated) and
`20261206102104_rls_identity_customers.sql` (RLS, grants, triggers, seed).

| Table | Columns | Constraints and notes |
|---|---|---|
| `app_users` | `id` (= `auth.users.id`, cascade), `email`, `full_name`, `role` (`ADMIN`/`CUSTOMER`), `status` (`ACTIVE`/`DISABLED`), timestamps | Source of truth for roles. Never trust JWT metadata. |
| `customers` | `business_name`, `tax_id`, `business_type` (`RESTAURANT`/`BAKERY`/`GROCERY`/`RETAILER`/`DISTRIBUTOR`/`OTHER`), `contact_name`, `email`, `phone`, `billing_address_line`, `billing_city`, `billing_postal_code`, `billing_province`, `estimated_order_volume`, `notes` (admin-only), `status` (`PENDING_APPROVAL`/`ACTIVE`/`REJECTED`/`DEACTIVATED`), `price_list_id`, `approved_at`, `approved_by_user_id`, `rejected_at`, `rejected_by_user_id`, `rejection_reason`, `deactivated_at`, timestamps | Unique `tax_id` (normalized). Checks: `ACTIVE ⇒ price_list_id`, `REJECTED ⇒ rejection_reason`, 5-digit postal code. FK `price_list_id` restrict; approver/rejecter FKs set null. Indexes: `status`, `created_at`. A registration *is* a customer in `PENDING_APPROVAL`. |
| `customer_users` | PK (`customer_id`, `user_id`), `created_at` | Unique `user_id`: one customer per user; several users per customer possible. Cascade on both FKs. |
| `customer_delivery_addresses` | `customer_id`, `label` (default "Principal"), `address_line`, `city`, `postal_code`, `province`, `instructions`, `is_default`, timestamps | Partial unique index: one default per customer. 5-digit postal code check. |
| `price_lists` | `name` (unique), `description`, `archived_at`, timestamps | Seeded "Tarifa general" in M1; management in M2. |

### Catalog and pricing (Milestone 2 — implemented)

Migrations: `20261206105141_catalog_pricing.sql` (generated) and
`20261206105156_rls_catalog_pricing.sql` (RLS helpers, grants, policies).
Decisions: ADR-0016.

| Table | Columns | Constraints and notes |
|---|---|---|
| `products` | `sku`, `name`, `description`, `vat_rate_bp`, `is_available`, `archived_at`, timestamps | Unique `sku`; check `^[A-Z0-9][A-Z0-9._-]{0,39}$`; VAT 0–10000 bp (ADR-0007). Index `name`. Archived, never deleted. |
| `product_formats` | `product_id`, `name`, `unit` (`UNIT`/`PACKAGE`/`BOX`/`KILOGRAM`/`LITER`), `decimals` (0–3), `min_quantity_milli`, `step_milli`, `nominal_weight_milli` (M4, nullable: kg in thousandths, 1–1,000,000, only for UNIT/PACKAGE/BOX), `is_available`, `sort_order` (0–999), `archived_at`, timestamps | Checks mirror `createQuantityRule` (ADR-0008): step > 0 and representable with `decimals`; minimum > 0 and a multiple of step. FK product restrict. Index `product_id`. |
| `product_images` | `product_id`, `storage_key`, `content_type`, `alt_text`, `sort_order`, `created_at` | Unique `storage_key` (`products/<productId>/<uuid>` in bucket `product-images`); content type JPEG/PNG/WebP; cascade with product. |
| `price_lists` | (above) | Unique index on `lower(name)`. |
| `price_list_items` | PK (`price_list_id`, `product_format_id`), `unit_price_cents` (bigint, > 0, net of VAT), timestamps | Missing row ⇒ format not offered to that list. FKs restrict. Index `product_format_id`. |

**Storage:** private bucket `product-images` (`supabase/config.jsonc`: 4 MiB,
JPEG/PNG/WebP). Only the server writes, with the secret key; images are
served by `/imagenes/productos/[id]` after authorization (ADR-0016).

### Ordering (Milestone 3 — implemented)

Migrations: `20261206112648_orders.sql` (generated) and
`20261206112819_rls_orders.sql` (RLS, grants, trigger, numbering function,
settings row). Decisions: ADR-0017.

| Table | Columns | Constraints and notes |
|---|---|---|
| `carts` | PK `customer_id` (cascade), `version`, `updated_at` | One per customer; `version` increases on every change and is checked when placing an order. |
| `cart_items` | PK (`customer_id`, `product_format_id`), `quantity_milli`, `added_at` | 0 < quantity ≤ 99,999,000. No prices: always recalculated. Format FK restrict. |
| `orders` | `order_number` (unique), `customer_id`, `placed_by_user_id`, `status` (enum `order_status`), `requested_delivery_date` (date), `price_list_id`, `customer_business_name`, `customer_tax_id`, `delivery_address_line`, `delivery_city`, `delivery_postal_code`, `delivery_province`, `delivery_instructions`, `notes`, `tax_base_cents`, `vat_total_cents`, `total_cents`, `placed_at`, `updated_at` | Number check `^PED-[0-9]{4}-[0-9]{6,}$`; amounts ≥ 0 and `total = base + VAT`; notes ≤ 500. Indexes (`customer_id`, `placed_at desc`) and (`requested_delivery_date`, `status`). FKs restrict. Only `status`/`updated_at` can change (trigger). No route column: the route is the customer's (ADR-0020 §2). |
| `order_items` | `order_id` (cascade), `product_id`, `product_format_id`, `product_name`, `sku`, `format_name`, `unit`, `decimals`, `nominal_weight_milli` (M4, nullable snapshot; null on older orders), `quantity_milli`, `unit_price_cents`, `vat_rate_bp`, `line_net_cents`, `position` | Unique (`order_id`, `position`); quantity > 0, price > 0, VAT 0–10000. Insert-only. Index `product_format_id`. |
| `order_status_history` | `order_id` (cascade), `from_status`, `to_status`, `changed_by_user_id`, `changed_by_role` (`ADMIN`/`CUSTOMER`), `reason` (≤ 500), `changed_at` | Append-only (ADR-0010). Index (`order_id`, `changed_at`). |
| `delivery_settings` | PK `id` = 1, `delivery_weekdays` (smallint[] ⊆ 1–7, non-empty), `cutoff_minutes` (0–1439), `lead_days` (0–14), `horizon_days` (1–90, ≥ lead), `minimum_order_cents` (≥ 0), `updated_at` | Single row (ADR-0013). Migration inserts invented starting values. |
| `delivery_blackout_dates` | PK `date`, `reason` (≤ 200), `created_at` | Days without delivery. |
| `document_counters` | PK (`series`, `year`), `last_value` | No grants; only `app.next_document_number()`. Series `PED` (orders) and `ALB` (delivery notes, M4). |

### Operations, delivery and company settings (Milestone 4 — implemented)

Migrations: `20261206193411_admin_operations.sql` (generated) and
`20261206193442_rls_admin_operations.sql` (RLS, grants, immutability
triggers, settings row). Decisions: ADR-0019, ADR-0020. The earlier plan's
`orders.delivery_route_id` and `delivery_notes.pdf_storage_key` were dropped
(ADR-0020 §2 and §8).

| Table | Columns | Constraints and notes |
|---|---|---|
| `delivery_routes` | `name`, `description`, `is_active`, timestamps | Unique index on `lower(name)`; name 1–100, description ≤ 300. Deactivated, never deleted. |
| `delivery_route_customers` | PK `customer_id` (cascade), `route_id` (restrict), `assigned_at` | One route per customer. Index `route_id`. |
| `delivery_notes` | `order_id` (restrict), `status` (enum `delivery_note_status`: `DRAFT`/`ISSUED`/`VOIDED`), `number` (unique, null while DRAFT), `valued`, `observations` (≤ 1000), `snapshot` jsonb (supplier incl. logo key and legal fields, customer, delivery address, order number and date, delivery date, route name), `created_by_user_id`, `created_at`, `issued_at`, `issued_by_user_id`, `voided_at`, `voided_by_user_id`, `voided_reason` (1–500) | Partial unique index `delivery_notes_one_active_per_order` (`order_id` where status ≠ VOIDED). Number check `^ALB-[0-9]{4}-[0-9]{6,}$`. Shape checks per status (a draft has no number, snapshot or issue data; issued and voided rows have them; only voided rows have void data). Index (`order_id`, `created_at desc`). |
| `delivery_note_lines` | `delivery_note_id` (cascade), `order_item_id` (restrict), `position`, snapshots (`product_name`, `sku`, `format_name`, `unit`, `decimals`, `nominal_weight_milli`), `requested_milli`, `delivered_milli`, `actual_weight_milli` (nullable), `unit_price_cents` (NOT NULL), `vat_rate_bp` | Unique (note, `position`) and (note, `order_item_id`). Requested > 0; delivered 0–99,999,000; actual weight > 0 and only with a nominal weight; price > 0; VAT 0–10000. Requested, delivered and actual weight are independent; orders and formats are never updated from them (ADR-0019 §2). Prices stored even on non-valued notes; no line amounts or totals until the pricing basis is confirmed (ADR-0020 §7). |
| `company_settings` | PK `id` = 1, `legal_name`, `commercial_name`, `tax_id`, `fiscal_address_line`, `fiscal_postal_code`, `fiscal_city`, `fiscal_province`, `phone`, `email`, `logo_storage_key`, `mercantile_registry`, `sanitary_registry_number` (RGSEAA), `delivery_note_legal_text` (≤ 1000), `price_display_mode` (enum: `NET_PLUS_VAT` default / `VAT_INCLUSIVE`), `default_delivery_note_valued` (default false), `updated_at` | Single row, inserted empty by the migration. 5-digit postal code; logo key `^company/logo-<uuid>$` (private bucket `product-images`; old logos kept because issued notes reference them). Legal name, tax id and fiscal address required to issue notes (`COMPANY_DATA_INCOMPLETE`). Snapshotted into each issued note. |

### Configuration and notifications

| Table | Milestone | Notes |
|---|---|---|
| Equivalence surcharge | — | **Not modeled** (ADR-0018 §2). If confirmed: per-customer flag, surcharge rates as data, additive snapshot columns. |
| `customer_delivery_rules` | later | Optional per-customer overrides (ADR-0013); deferred until the business needs them. |
| `notification_log` | 5 ✅ | `kind` (enum `notification_kind`), `recipient` (null when there is no office e-mail), `payload` jsonb (strings the e-mail is rendered from, so retries re-render it), `status` (`PENDING`/`SENT`/`FAILED`/`SKIPPED`), `attempts`, `last_error_code` (stable code only, checked `^[A-Z0-9_]{1,60}$`: never provider messages), `provider_message_id`, `created_at`, `last_attempt_at`, `sent_at` (set iff `SENT`). Indexes on `created_at` and `(status, created_at)`. RLS: admins read; no user writes (the application writes as a system operation). |

## 3. Important constraints and indexes (planned)

- `orders (customer_id, placed_at desc)`, `orders (requested_delivery_date, status)`, `order_items (product_format_id)` (plus the unique (`order_id`, `position`)), `order_status_history (order_id, changed_at)` — implemented (M3).
- `price_list_items (product_format_id)`, `product_formats (product_id)`, `products (name)`, unique `products (sku)`, unique `lower(price_lists.name)` — implemented (M2).
- `customers (status)`, `customers (created_at)`, unique `customers (tax_id)` — implemented (M1).
- Checks: positive prices, VAT 0–10000 and format rule invariants — implemented (M2); quantities > 0, totals consistent, settings ranges — implemented (M3).

## 4. Important queries

- **Preparation consolidation** (M4, implemented): one query reads the lines
  of orders with `requested_delivery_date = :date` and `status IN (:included)`
  (index (`requested_delivery_date`, `status`)); the domain sums
  `quantity_milli` per `product_format_id` with order count and drill-down.
  No N+1. The route sheet uses one query for the day's orders and one for
  their customers' routes.
- **Price resolution** (M2, implemented): one query on `price_list_items`
  for all requested formats, filtered by `app.current_price_list_id()`.
  The customer catalog runs a fixed number of queries per page (products,
  formats, images, prices), never one per product.

## 5. Data ownership

| Data | Owner module | Writers |
|---|---|---|
| users, roles (`app_users`) | identity | identity |
| customers, logins, addresses | customers | customers (admin approval) |
| products, formats, images | catalog | catalog |
| price lists | pricing | pricing |
| carts, orders, items, history, delivery settings, blackout dates, document counters | orders | orders |
| routes, route assignments, delivery notes and lines | delivery | delivery |
| company settings, logo | company | company |
| notification log | notifications | notifications |

Modules read other modules' data only through their public APIs (or read-only
query services they expose), never by writing to their tables. A module's table
definitions may import another module's tables **only to declare foreign keys**
(ADR-0015); the provisioning flow writes `app_users` through identity and the
customer rows through customers, wired by the composition root.

## 6. Migration strategy

1. Edit `src/modules/<m>/infrastructure/persistence/*.schema.ts`.
2. `pnpm db:generate` → SQL in `supabase/migrations/` (review it!).
3. For RLS helpers/grants/triggers: `pnpm drizzle-kit generate --custom --name <name>`.
4. Apply locally: `pnpm db:reset` (recreates the local DB from migrations + seed).
5. Hosted: `supabase db push` from CI or a maintainer machine (Milestone 5 docs).

Never edit an applied migration; add a new one. Never change the hosted schema
from the dashboard.

## 7. RLS policies

Pattern (ADR-0004): `enable row level security`; `revoke all … from anon,
authenticated`; then grant only what is needed to `authenticated`. The Data
API does not expose `public`, so these policies are the second barrier behind
the use cases; the application connects through `withUserContext`
(transaction-scoped role `authenticated` + JWT claims, set in one
statement, ADR-0028).

Helper functions in schema `app` (`security definer`, `stable`,
`search_path = ''`): `app.is_admin()` (ACTIVE admin) and
`app.current_customer_id()` (customer of an ACTIVE user); from M2
`app.is_active_customer()` and `app.current_price_list_id()` (the list of
the current customer, only while it is ACTIVE).

| Table | Grants to `authenticated` | Policies |
|---|---|---|
| `app_users` | SELECT | own row, or admin |
| `customers` | SELECT, UPDATE | own customer, or admin |
| `customer_users` | SELECT | own customer's links, or admin |
| `customer_delivery_addresses` | SELECT, INSERT, UPDATE | own customer's addresses, or admin |
| `price_lists` | SELECT, INSERT, UPDATE | read: admin, or the list assigned to own customer; write: admin |
| `products` | SELECT, INSERT, UPDATE | read: admin, or non-archived rows for an active customer; write: admin |
| `product_formats` | SELECT, INSERT, UPDATE | read: admin, or non-archived formats of non-archived products for an active customer; write: admin |
| `product_images` | SELECT, INSERT, UPDATE, DELETE | read: admin, or images of non-archived products for an active customer; write: admin |
| `price_list_items` | SELECT, INSERT, UPDATE, DELETE | read: admin, or rows of `app.current_price_list_id()`; write: admin |
| `carts`, `cart_items` | SELECT, INSERT, UPDATE, DELETE | own customer, only while ACTIVE; admins have no access |
| `orders` | SELECT, INSERT, UPDATE | read: own customer or admin; insert: own ACTIVE customer, status PENDING, `placed_by_user_id = auth.uid()`; update: own customer or admin, limited by trigger |
| `order_items` | SELECT, INSERT | read: own orders or admin; insert: into own PENDING orders of an ACTIVE customer |
| `order_status_history` | SELECT, INSERT | read: own orders or admin; insert: as oneself, admin (role ADMIN) or own ACTIVE customer (role CUSTOMER, to PENDING/CANCELLED) |
| `delivery_settings` | SELECT, UPDATE | read: admin or active customer; update: admin |
| `delivery_blackout_dates` | SELECT, INSERT, DELETE | read: admin or active customer; write: admin |
| `company_settings` | SELECT, UPDATE | read: admin or active customer; update: admin |
| `delivery_routes` | SELECT, INSERT, UPDATE | admin only |
| `delivery_route_customers` | SELECT, INSERT, UPDATE, DELETE | admin only |
| `delivery_notes` | SELECT, INSERT, UPDATE, DELETE | admin only; insert only as DRAFT with `created_by_user_id = auth.uid()`; delete only DRAFT; updates limited by trigger |
| `delivery_note_lines` | SELECT, INSERT, UPDATE | admin only; limited by trigger |
| `document_counters` | none | only through `app.next_document_number(series, year)` (SECURITY DEFINER: PED for active customers, any series for admins) |

Writes during registration and account creation run in
`withPrivilegedTransaction` (no user context exists yet), justified in the
repositories.

**Order protection trigger** (M3): `app.protect_order_columns` freezes
every column of `orders` except `status` and `updated_at` for every role,
and lets a non-admin only move PENDING → CANCELLED (SQLSTATE 42501).

**Delivery-note immutability triggers** (M4, for every role):
`app.protect_delivery_notes` keeps `order_id`, creator and creation time
fixed, lets a DRAFT stay a draft or become ISSUED, and lets an ISSUED note
only become VOIDED changing the void columns; anything else fails ("Issued
delivery notes cannot be changed"). `app.protect_delivery_note_lines` allows
inserts and updates only while the note is a DRAFT, and updates only of
`delivered_milli` and `actual_weight_milli`.

**Column protection triggers** (`security invoker`): for a non-admin
`authenticated` user, `app.protect_customer_columns` only allows
`contact_name`, `phone` and `updated_at` to change on `customers`, and
`app.protect_delivery_address_columns` forbids changing `customer_id` and
`is_default` (SQLSTATE 42501).

Integration tests (`tests/integration/customers/rls-policies.int.test.ts`,
`tests/integration/catalog/rls-catalog-pricing.int.test.ts`,
`tests/integration/orders/rls-orders.int.test.ts`,
`tests/integration/delivery/rls-delivery.int.test.ts`) cover
cross-customer isolation, protected columns, archived rows, other lists'
prices, non-active customers, admin access, disabled admins, `anon`, and
the immutability of issued delivery notes. New
policies must come with tests.
