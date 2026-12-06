# Database

PostgreSQL (Supabase) accessed through Drizzle ORM. Decisions: ADR-0002 (ORM and
migrations), ADR-0004 (RLS), ADR-0007 (money/VAT), ADR-0008 (quantities),
ADR-0009 (snapshots), ADR-0010 (order lifecycle), ADR-0013 (configuration).

> **Status:** Milestone 0 defines the target model. No application tables exist
> yet; each milestone creates its tables in migrations. Changes to this design
> must be reflected here (and in an ADR when significant).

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

### Identity and customers (Milestone 1)

| Table | Key columns | Notes |
|---|---|---|
| `app_users` | `id` (= `auth.users.id`), `role` (`ADMIN`/`CUSTOMER`), `status` (`ACTIVE`/`DISABLED`), `full_name`, `email` | Source of truth for roles. Never trust JWT metadata. |
| `customers` | `business_name`, `tax_id` (CIF/NIF, unique), `business_type`, `contact_name`, `email`, `phone`, billing address fields, `estimated_order_volume`, `status` (`PENDING_APPROVAL`/`ACTIVE`/`REJECTED`/`DEACTIVATED`), `price_list_id`, `approved_at`, `approved_by`, `rejection_reason` | A registration *is* a customer in `PENDING_APPROVAL`. Check: `ACTIVE ⇒ price_list_id IS NOT NULL`. |
| `customer_users` | PK (`customer_id`, `user_id`), `user_id` unique | One customer per user; many users per customer possible. |
| `customer_delivery_addresses` | `customer_id`, `label`, `address_line`, `city`, `postal_code`, `province`, `notes`, `is_default` | Partial unique index: one default per customer. |

### Catalog and pricing (Milestone 2)

| Table | Key columns | Notes |
|---|---|---|
| `products` | `sku` (unique), `name`, `description`, `vat_rate_bp` (0–10000), `is_available`, `archived_at` | VAT per product (ADR-0007). |
| `product_formats` | `product_id`, `name`, `unit` (enum), `decimals` (0–3), `min_quantity_milli`, `step_milli`, `is_available`, `sort_order`, `archived_at` | Checks mirror `createQuantityRule` invariants (ADR-0008). |
| `product_images` | `product_id`, `storage_key`, `alt_text`, `sort_order` | Files in Supabase Storage via `FileStorage` port. |
| `price_lists` | `name` (unique), `description`, `archived_at` | e.g. "Restauración", "Distribuidor". |
| `price_list_items` | PK (`price_list_id`, `product_format_id`), `unit_price_cents` (≥ 0, net of VAT) | Missing row ⇒ format not orderable for that list. |

### Ordering (Milestone 3)

| Table | Key columns | Notes |
|---|---|---|
| `carts` / `cart_items` | `customer_id` (unique); `product_format_id`, `quantity_milli` | No prices stored: always recalculated. (Final design confirmed in M3.) |
| `orders` | `order_number` (unique, `PED-YYYY-NNNNNN`), `customer_id`, `placed_by_user_id`, `status`, `requested_delivery_date`, `price_list_id`, `delivery_route_id`, customer & address snapshot columns, `notes`, `tax_base_cents`, `vat_total_cents`, `total_cents`, `placed_at` | Totals computed server-side (ADR-0007/0009). |
| `order_items` | `order_id`, `product_id`, `product_format_id`, snapshots (`product_name`, `format_name`, `unit`, `decimals`), `quantity_milli`, `unit_price_cents`, `vat_rate_bp`, `line_net_cents`, `position` | Immutable after creation. |
| `order_status_history` | `order_id`, `from_status`, `to_status`, `changed_by_user_id`, `changed_by_role`, `reason`, `changed_at` | Append-only audit trail (ADR-0010). |

### Operations and delivery (Milestone 4)

| Table | Key columns | Notes |
|---|---|---|
| `delivery_routes` | `name` (unique), `description`, `is_active` | Basic grouping, no optimization. |
| `delivery_route_customers` | PK `customer_id`, `route_id` | Default route per customer. |
| `delivery_notes` | `number` (unique, `ALB-YYYY-NNNNNN`), `order_id`, `status` (`DRAFT`/`ISSUED`/`VOIDED`), `valued`, `issued_at`, `delivery_date`, `snapshot jsonb`, `observations`, `pdf_storage_key`, `voided_reason` | Immutable once ISSUED (enforced by trigger + use case). |
| `delivery_note_lines` | `delivery_note_id`, `order_item_id`, description snapshot, `unit`, `requested_quantity_milli`, `delivered_quantity_milli`, `unit_price_cents` (nullable) | Delivered ≠ requested allowed (catch weight). |
| `document_counters` | PK (`series`, `year`), `last_value` | `SELECT … FOR UPDATE` in the issuing transaction. |

### Configuration and notifications

| Table | Milestone | Notes |
|---|---|---|
| `company_settings` | 3–4 | Single row (supplier data for documents, price display mode, valued notes default, minimum order, cutoff time, lead days). |
| `delivery_weekdays`, `delivery_blackout_dates`, `customer_delivery_rules` | 3 | Configurable schedule (ADR-0013). |
| `notification_log` | 5 | `type`, `recipient`, `entity_type`, `entity_id`, `status`, `attempts`, `last_error`, timestamps. |

## 3. Important constraints and indexes (planned)

- `orders (customer_id, placed_at desc)` – customer history.
- `orders (requested_delivery_date, status)` – dashboard and consolidation.
- `order_items (order_id)`, `order_items (product_format_id)`.
- `order_status_history (order_id, changed_at)`.
- `price_list_items (product_format_id)`.
- `customers (status)`, unique `customers (tax_id)`.
- Checks: non-negative money; `quantity_milli > 0`; VAT 0–10000; format rule invariants.

## 4. Important queries

- **Preparation consolidation** (M4): sum `order_items.quantity_milli` grouped by
  `product_format_id` for orders with `requested_delivery_date = :date` and
  `status IN (:included)`; include order count and drill-down to contributing
  orders. Single aggregate query, no N+1.
- **Price resolution** (M2–3): one query joining formats with the customer's
  `price_list_items` for all requested formats.

## 5. Data ownership

| Data | Owner module | Writers |
|---|---|---|
| users, roles | identity | identity |
| customers, addresses | customers | customers (admin approval) |
| products, formats, images | catalog | catalog |
| price lists | pricing | pricing |
| carts, orders, items, history | orders | orders |
| routes, delivery notes, counters | delivery | delivery |
| notification log | notifications | notifications |

Modules read other modules' data only through their public APIs (or read-only
query services they expose), never by writing to their tables.

## 6. Migration strategy

1. Edit `src/modules/<m>/infrastructure/persistence/*.schema.ts`.
2. `pnpm db:generate` → SQL in `supabase/migrations/` (review it!).
3. For RLS helpers/grants/triggers: `pnpm drizzle-kit generate --custom --name <name>`.
4. Apply locally: `pnpm db:reset` (recreates the local DB from migrations + seed).
5. Hosted: `supabase db push` from CI or a maintainer machine (Milestone 5 docs).

Never edit an applied migration; add a new one. Never change the hosted schema
from the dashboard.

## 7. RLS policies

Pattern (ADR-0004), implemented per table from Milestone 1:
- `enable row level security`; `revoke all … from anon`;
  `grant <needed> … to authenticated`.
- Helper functions (`security definer`, `stable`, fixed `search_path`):
  `app.current_customer_id()`, `app.is_admin()`, `app.is_active_customer()`.
- Customer policies: rows where `customer_id = app.current_customer_id()` and
  customer active. Catalog read: active customers. Admin policies: `app.is_admin()`.
- Each policy has integration tests (cross-customer isolation is mandatory).
