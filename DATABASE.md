# Database

PostgreSQL (Supabase) accessed through Drizzle ORM. Decisions: ADR-0002 (ORM and
migrations), ADR-0004 (RLS), ADR-0007 (money/VAT), ADR-0008 (quantities),
ADR-0009 (snapshots), ADR-0010 (order lifecycle), ADR-0013 (configuration).

> **Status:** Milestone 1 tables exist (identity, customers, minimal price
> lists); later sections are the target model for coming milestones. Each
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
  DELIVERY_ROUTES ||--o{ ORDERS : "delivers"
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
| `products` | `sku`, `name`, `description`, `vat_rate_bp`, `is_available`, `archived_at`, timestamps | Unique `sku`; check `^[A-Z0-9][A-Z0-9._-]{0,39}# Database

PostgreSQL (Supabase) accessed through Drizzle ORM. Decisions: ADR-0002 (ORM and
migrations), ADR-0004 (RLS), ADR-0007 (money/VAT), ADR-0008 (quantities),
ADR-0009 (snapshots), ADR-0010 (order lifecycle), ADR-0013 (configuration).

> **Status:** Milestone 1 tables exist (identity, customers, minimal price
> lists); later sections are the target model for coming milestones. Each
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
  DELIVERY_ROUTES ||--o{ ORDERS : "delivers"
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
; VAT 0–10000 bp (ADR-0007). Index `name`. Archived, never deleted. |
| `product_formats` | `product_id`, `name`, `unit` (`UNIT`/`PACKAGE`/`BOX`/`KILOGRAM`/`LITER`), `decimals` (0–3), `min_quantity_milli`, `step_milli`, `is_available`, `sort_order` (0–999), `archived_at`, timestamps | Checks mirror `createQuantityRule` (ADR-0008): step > 0 and representable with `decimals`; minimum > 0 and a multiple of step. FK product restrict. Index `product_id`. |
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
| `orders` | `order_number` (unique), `customer_id`, `placed_by_user_id`, `status` (enum `order_status`), `requested_delivery_date` (date), `price_list_id`, `customer_business_name`, `customer_tax_id`, `delivery_address_line`, `delivery_city`, `delivery_postal_code`, `delivery_province`, `delivery_instructions`, `notes`, `tax_base_cents`, `vat_total_cents`, `total_cents`, `placed_at`, `updated_at` | Number check `^PED-[0-9]{4}-[0-9]{6,}# Database

PostgreSQL (Supabase) accessed through Drizzle ORM. Decisions: ADR-0002 (ORM and
migrations), ADR-0004 (RLS), ADR-0007 (money/VAT), ADR-0008 (quantities),
ADR-0009 (snapshots), ADR-0010 (order lifecycle), ADR-0013 (configuration).

> **Status:** Milestone 1 tables exist (identity, customers, minimal price
> lists); later sections are the target model for coming milestones. Each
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
  DELIVERY_ROUTES ||--o{ ORDERS : "delivers"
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
| `products` | `sku`, `name`, `description`, `vat_rate_bp`, `is_available`, `archived_at`, timestamps | Unique `sku`; check `^[A-Z0-9][A-Z0-9._-]{0,39}# Database

PostgreSQL (Supabase) accessed through Drizzle ORM. Decisions: ADR-0002 (ORM and
migrations), ADR-0004 (RLS), ADR-0007 (money/VAT), ADR-0008 (quantities),
ADR-0009 (snapshots), ADR-0010 (order lifecycle), ADR-0013 (configuration).

> **Status:** Milestone 1 tables exist (identity, customers, minimal price
> lists); later sections are the target model for coming milestones. Each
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
  DELIVERY_ROUTES ||--o{ ORDERS : "delivers"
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
; VAT 0–10000 bp (ADR-0007). Index `name`. Archived, never deleted. |
| `product_formats` | `product_id`, `name`, `unit` (`UNIT`/`PACKAGE`/`BOX`/`KILOGRAM`/`LITER`), `decimals` (0–3), `min_quantity_milli`, `step_milli`, `is_available`, `sort_order` (0–999), `archived_at`, timestamps | Checks mirror `createQuantityRule` (ADR-0008): step > 0 and representable with `decimals`; minimum > 0 and a multiple of step. FK product restrict. Index `product_id`. |
| `product_images` | `product_id`, `storage_key`, `content_type`, `alt_text`, `sort_order`, `created_at` | Unique `storage_key` (`products/<productId>/<uuid>` in bucket `product-images`); content type JPEG/PNG/WebP; cascade with product. |
| `price_lists` | (above) | Unique index on `lower(name)`. |
| `price_list_items` | PK (`price_list_id`, `product_format_id`), `unit_price_cents` (bigint, > 0, net of VAT), timestamps | Missing row ⇒ format not offered to that list. FKs restrict. Index `product_format_id`. |

**Storage:** private bucket `product-images` (`supabase/config.jsonc`: 4 MiB,
JPEG/PNG/WebP). Only the server writes, with the secret key; images are
served by `/imagenes/productos/[id]` after authorization (ADR-0016).

; amounts ≥ 0 and `total = base + VAT`; notes ≤ 500. Indexes (`customer_id`, `placed_at desc`) and (`requested_delivery_date`, `status`). FKs restrict. Only `status`/`updated_at` can change (trigger). `delivery_route_id` arrives in M4. |
| `order_items` | `order_id` (cascade), `product_id`, `product_format_id`, `product_name`, `sku`, `format_name`, `unit`, `decimals`, `quantity_milli`, `unit_price_cents`, `vat_rate_bp`, `line_net_cents`, `position` | Unique (`order_id`, `position`); quantity > 0, price > 0, VAT 0–10000. Insert-only. Index `product_format_id`. |
| `order_status_history` | `order_id` (cascade), `from_status`, `to_status`, `changed_by_user_id`, `changed_by_role` (`ADMIN`/`CUSTOMER`), `reason` (≤ 500), `changed_at` | Append-only (ADR-0010). Index (`order_id`, `changed_at`). |
| `delivery_settings` | PK `id` = 1, `delivery_weekdays` (smallint[] ⊆ 1–7, non-empty), `cutoff_minutes` (0–1439), `lead_days` (0–14), `horizon_days` (1–90, ≥ lead), `minimum_order_cents` (≥ 0), `updated_at` | Single row (ADR-0013). Migration inserts invented starting values. |
| `delivery_blackout_dates` | PK `date`, `reason` (≤ 200), `created_at` | Days without delivery. |
| `document_counters` | PK (`series`, `year`), `last_value` | No grants; only `app.next_document_number()`. Series `PED` (orders); `ALB` reserved for M4. |

### Operations and delivery (Milestone 4)

| Table | Key columns | Notes |
|---|---|---|
| `delivery_routes` | `name` (unique), `description`, `is_active` | Basic grouping, no optimization. |
| `delivery_route_customers` | PK `customer_id`, `route_id` | Default route per customer. |
| `delivery_notes` | `number` (unique, `ALB-YYYY-NNNNNN`), `order_id`, `status` (`DRAFT`/`ISSUED`/`VOIDED`), `valued`, `issued_at`, `delivery_date`, `snapshot jsonb`, `observations`, `pdf_storage_key`, `voided_reason` | Immutable once ISSUED (enforced by trigger + use case). |
| `delivery_note_lines` | `delivery_note_id`, `order_item_id`, description snapshot, `unit`, `requested_quantity_milli`, `delivered_quantity_milli`, `unit_price_cents` (nullable) | Delivered ≠ requested allowed (catch weight). Both quantities kept independently; `order_items` is never updated (ADR-0018 §1). Whether the valued amount uses the delivered quantity is pending confirmation. |
| `document_counters` | (implemented in M3, see above) | Delivery notes use series `ALB` through `app.next_document_number()`. |

### Configuration and notifications

| Table | Milestone | Notes |
|---|---|---|
| `company_settings` | 4 | Single row, admin-editable (ADR-0018 §3): `legal_name`, `commercial_name`, `tax_id`, `fiscal_address_line`, `fiscal_postal_code`, `fiscal_city`, `fiscal_province`, `phone`, `email`, `logo_storage_key` (private storage); plus price display mode and valued-notes default. Snapshotted into each delivery note. Delivery rules live in `delivery_settings` (M3, ADR-0017). |
| Equivalence surcharge | — | **Not modeled** (ADR-0018 §2). If confirmed: per-customer flag, surcharge rates as data, additive snapshot columns. |
| `customer_delivery_rules` | later | Optional per-customer overrides (ADR-0013); deferred until the business needs them. |
| `notification_log` | 5 | `type`, `recipient`, `entity_type`, `entity_id`, `status`, `attempts`, `last_error`, timestamps. |

## 3. Important constraints and indexes (planned)

- `orders (customer_id, placed_at desc)`, `orders (requested_delivery_date, status)`, `order_items (product_format_id)` (plus the unique (`order_id`, `position`)), `order_status_history (order_id, changed_at)` — implemented (M3).
- `price_list_items (product_format_id)`, `product_formats (product_id)`, `products (name)`, unique `products (sku)`, unique `lower(price_lists.name)` — implemented (M2).
- `customers (status)`, `customers (created_at)`, unique `customers (tax_id)` — implemented (M1).
- Checks: positive prices, VAT 0–10000 and format rule invariants — implemented (M2); quantities > 0, totals consistent, settings ranges — implemented (M3).

## 4. Important queries

- **Preparation consolidation** (M4): sum `order_items.quantity_milli` grouped by
  `product_format_id` for orders with `requested_delivery_date = :date` and
  `status IN (:included)`; include order count and drill-down to contributing
  orders. Single aggregate query, no N+1.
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
| routes, delivery notes, counters | delivery | delivery |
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
(transaction-scoped `set local role authenticated` + JWT claims).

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
| `document_counters` | none | only through `app.next_document_number(series, year)` (SECURITY DEFINER: PED for active customers, any series for admins) |

Writes during registration and account creation run in
`withPrivilegedTransaction` (no user context exists yet), justified in the
repositories.

**Order protection trigger** (M3): `app.protect_order_columns` freezes
every column of `orders` except `status` and `updated_at` for every role,
and lets a non-admin only move PENDING → CANCELLED (SQLSTATE 42501).

**Column protection triggers** (`security invoker`): for a non-admin
`authenticated` user, `app.protect_customer_columns` only allows
`contact_name`, `phone` and `updated_at` to change on `customers`, and
`app.protect_delivery_address_columns` forbids changing `customer_id` and
`is_default` (SQLSTATE 42501).

Integration tests (`tests/integration/customers/rls-policies.int.test.ts`,
`tests/integration/catalog/rls-catalog-pricing.int.test.ts`,
`tests/integration/orders/rls-orders.int.test.ts`) cover
cross-customer isolation, protected columns, archived rows, other lists'
prices, non-active customers, admin access, disabled admins and `anon`. New
policies must come with tests.
