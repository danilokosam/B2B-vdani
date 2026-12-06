import { sql } from "drizzle-orm";
import {
  bigint,
  check,
  date,
  index,
  integer,
  pgEnum,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";
// Other modules' tables are imported only to declare foreign keys (ADR-0015).
import { measurementUnit, productFormats, products } from "@/modules/catalog/infrastructure/persistence/catalog.schema";
import { customers } from "@/modules/customers/infrastructure/persistence/customers.schema";
import { appUsers } from "@/modules/identity/infrastructure/persistence/identity.schema";
import { priceLists } from "@/modules/pricing/infrastructure/persistence/pricing.schema";

/**
 * Table definitions may not import the domain (ARCHITECTURE.md), so the
 * statuses are repeated here; orders.schema.test.ts keeps both lists equal.
 */
export const orderStatus = pgEnum("order_status", [
  "PENDING",
  "CONFIRMED",
  "PREPARING",
  "READY_FOR_DELIVERY",
  "IN_DELIVERY",
  "DELIVERED",
  "CANCELLED",
]);

/**
 * One cart per customer. No prices are stored: they are recalculated on every
 * read (ADR-0017). `version` increases on every change so that placing an
 * order can detect a stale or doubly submitted cart.
 */
export const carts = pgTable("carts", {
  customerId: uuid("customer_id")
    .primaryKey()
    .references(() => customers.id, { onDelete: "cascade" }),
  version: integer("version").notNull().default(0),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}).enableRLS();

export const cartItems = pgTable(
  "cart_items",
  {
    customerId: uuid("customer_id")
      .notNull()
      .references(() => carts.customerId, { onDelete: "cascade" }),
    productFormatId: uuid("product_format_id")
      .notNull()
      .references(() => productFormats.id, { onDelete: "restrict" }),
    quantityMilli: integer("quantity_milli").notNull(),
    addedAt: timestamp("added_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.customerId, table.productFormatId] }),
    index("cart_items_product_format_id_idx").on(table.productFormatId),
    check("cart_items_quantity_range", sql`${table.quantityMilli} > 0 and ${table.quantityMilli} <= 99999000`),
  ],
).enableRLS();

/**
 * Orders with the snapshots ADR-0009 requires (customer, address, totals).
 * Only `status` and `updated_at` may ever change (trigger
 * `app.protect_order_columns`).
 */
export const orders = pgTable(
  "orders",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orderNumber: text("order_number").notNull().unique(),
    customerId: uuid("customer_id")
      .notNull()
      .references(() => customers.id, { onDelete: "restrict" }),
    placedByUserId: uuid("placed_by_user_id")
      .notNull()
      .references(() => appUsers.id, { onDelete: "restrict" }),
    status: orderStatus("status").notNull().default("PENDING"),
    requestedDeliveryDate: date("requested_delivery_date").notNull(),
    priceListId: uuid("price_list_id").references(() => priceLists.id, { onDelete: "restrict" }),
    customerBusinessName: text("customer_business_name").notNull(),
    customerTaxId: text("customer_tax_id").notNull(),
    deliveryAddressLine: text("delivery_address_line").notNull(),
    deliveryCity: text("delivery_city").notNull(),
    deliveryPostalCode: text("delivery_postal_code").notNull(),
    deliveryProvince: text("delivery_province").notNull(),
    deliveryInstructions: text("delivery_instructions"),
    notes: text("notes"),
    taxBaseCents: bigint("tax_base_cents", { mode: "bigint" }).notNull(),
    vatTotalCents: bigint("vat_total_cents", { mode: "bigint" }).notNull(),
    totalCents: bigint("total_cents", { mode: "bigint" }).notNull(),
    placedAt: timestamp("placed_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("orders_customer_placed_idx").on(table.customerId, table.placedAt.desc()),
    index("orders_delivery_date_status_idx").on(table.requestedDeliveryDate, table.status),
    check("orders_amounts_non_negative", sql`${table.taxBaseCents} >= 0 and ${table.vatTotalCents} >= 0`),
    check("orders_total_consistent", sql`${table.totalCents} = ${table.taxBaseCents} + ${table.vatTotalCents}`),
    check("orders_notes_length", sql`char_length(${table.notes}) <= 500`),
    check("orders_number_format", sql`${table.orderNumber} ~ '^PED-[0-9]{4}-[0-9]{6,}$'`),
  ],
).enableRLS();

/** Immutable order lines: no UPDATE or DELETE is granted to `authenticated`. */
export const orderItems = pgTable(
  "order_items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    productId: uuid("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "restrict" }),
    productFormatId: uuid("product_format_id")
      .notNull()
      .references(() => productFormats.id, { onDelete: "restrict" }),
    productName: text("product_name").notNull(),
    sku: text("sku").notNull(),
    formatName: text("format_name").notNull(),
    unit: measurementUnit("unit").notNull(),
    decimals: smallint("decimals").notNull(),
    /** Snapshot of the format nominal weight (kg thousandths); null before M4 (ADR-0019). */
    nominalWeightMilli: integer("nominal_weight_milli"),
    quantityMilli: integer("quantity_milli").notNull(),
    unitPriceCents: bigint("unit_price_cents", { mode: "bigint" }).notNull(),
    vatRateBp: integer("vat_rate_bp").notNull(),
    lineNetCents: bigint("line_net_cents", { mode: "bigint" }).notNull(),
    position: smallint("position").notNull(),
  },
  (table) => [
    unique("order_items_order_position_key").on(table.orderId, table.position),
    index("order_items_product_format_id_idx").on(table.productFormatId),
    check("order_items_quantity_positive", sql`${table.quantityMilli} > 0`),
    check("order_items_price_positive", sql`${table.unitPriceCents} > 0`),
    check("order_items_line_net_non_negative", sql`${table.lineNetCents} >= 0`),
    check("order_items_vat_rate_range", sql`${table.vatRateBp} between 0 and 10000`),
    check("order_items_decimals_range", sql`${table.decimals} between 0 and 3`),
    check("order_items_nominal_weight_positive", sql`${table.nominalWeightMilli} is null or ${table.nominalWeightMilli} > 0`),
  ],
).enableRLS();

/** Append-only audit trail of status changes (ADR-0010). */
export const orderStatusHistory = pgTable(
  "order_status_history",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    fromStatus: orderStatus("from_status"),
    toStatus: orderStatus("to_status").notNull(),
    changedByUserId: uuid("changed_by_user_id")
      .notNull()
      .references(() => appUsers.id, { onDelete: "restrict" }),
    changedByRole: text("changed_by_role").notNull(),
    reason: text("reason"),
    changedAt: timestamp("changed_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("order_status_history_order_idx").on(table.orderId, table.changedAt),
    check("order_status_history_role", sql`${table.changedByRole} in ('ADMIN', 'CUSTOMER')`),
    check("order_status_history_reason_length", sql`char_length(${table.reason}) <= 500`),
  ],
).enableRLS();

/**
 * Delivery rules (ADR-0013), a single row edited by admins. Values are
 * configuration, never code; the migration inserts invented defaults.
 */
export const deliverySettings = pgTable(
  "delivery_settings",
  {
    id: smallint("id").primaryKey().default(1),
    deliveryWeekdays: smallint("delivery_weekdays").array().notNull(),
    cutoffMinutes: integer("cutoff_minutes").notNull(),
    leadDays: integer("lead_days").notNull(),
    horizonDays: integer("horizon_days").notNull(),
    minimumOrderCents: bigint("minimum_order_cents", { mode: "bigint" }).notNull().default(sql`0`),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    check("delivery_settings_single_row", sql`${table.id} = 1`),
    check(
      "delivery_settings_weekdays",
      sql`cardinality(${table.deliveryWeekdays}) between 1 and 7 and ${table.deliveryWeekdays} <@ array[1,2,3,4,5,6,7]::smallint[]`,
    ),
    check("delivery_settings_cutoff_range", sql`${table.cutoffMinutes} between 0 and 1439`),
    check("delivery_settings_lead_days_range", sql`${table.leadDays} between 0 and 14`),
    check("delivery_settings_horizon_range", sql`${table.horizonDays} between 1 and 90 and ${table.horizonDays} >= ${table.leadDays}`),
    check("delivery_settings_minimum_non_negative", sql`${table.minimumOrderCents} >= 0`),
  ],
).enableRLS();

export const deliveryBlackoutDates = pgTable(
  "delivery_blackout_dates",
  {
    date: date("date").primaryKey(),
    reason: text("reason"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [check("delivery_blackout_dates_reason_length", sql`char_length(${table.reason}) <= 200`)],
).enableRLS();

/**
 * Per-series, per-year counters for document numbers (orders now, delivery
 * notes in M4). Only reachable through `app.next_document_number()`.
 */
export const documentCounters = pgTable(
  "document_counters",
  {
    series: text("series").notNull(),
    year: integer("year").notNull(),
    lastValue: bigint("last_value", { mode: "number" }).notNull(),
  },
  (table) => [primaryKey({ columns: [table.series, table.year] })],
).enableRLS();
