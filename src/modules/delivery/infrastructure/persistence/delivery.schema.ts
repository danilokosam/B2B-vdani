import { sql } from "drizzle-orm";
import { bigint, boolean, check, index, integer, jsonb, pgEnum, pgTable, smallint, text, timestamp, unique, uniqueIndex, uuid } from "drizzle-orm/pg-core";
// Other modules' tables are imported only to declare foreign keys (ADR-0015).
import { measurementUnit } from "@/modules/catalog/infrastructure/persistence/catalog.schema";
import { customers } from "@/modules/customers/infrastructure/persistence/customers.schema";
import { appUsers } from "@/modules/identity/infrastructure/persistence/identity.schema";
import { orderItems, orders } from "@/modules/orders/infrastructure/persistence/orders.schema";

/** Repeated from the domain; delivery.schema.test.ts keeps both lists equal. */
export const deliveryNoteStatus = pgEnum("delivery_note_status", ["DRAFT", "ISSUED", "VOIDED"]);

/** Delivery routes: plain groups of customers, no optimization (ADR-0020). */
export const deliveryRoutes = pgTable(
  "delivery_routes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    description: text("description"),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("delivery_routes_name_lower_key").on(sql`lower(${table.name})`),
    check("delivery_routes_name_length", sql`char_length(${table.name}) between 1 and 100`),
    check("delivery_routes_description_length", sql`char_length(${table.description}) <= 300`),
  ],
).enableRLS();

/** A customer belongs to at most one route (the primary key). Orders carry no route. */
export const deliveryRouteCustomers = pgTable(
  "delivery_route_customers",
  {
    customerId: uuid("customer_id")
      .primaryKey()
      .references(() => customers.id, { onDelete: "cascade" }),
    routeId: uuid("route_id")
      .notNull()
      .references(() => deliveryRoutes.id, { onDelete: "restrict" }),
    assignedAt: timestamp("assigned_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("delivery_route_customers_route_idx").on(table.routeId)],
).enableRLS();

/**
 * Delivery notes (albaranes, ADR-0019/0020). DRAFT → ISSUED → VOIDED. Once
 * issued, only the void columns may change (trigger
 * `app.protect_delivery_notes`). At most one draft or issued note per order.
 */
export const deliveryNotes = pgTable(
  "delivery_notes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "restrict" }),
    status: deliveryNoteStatus("status").notNull().default("DRAFT"),
    number: text("number").unique(),
    valued: boolean("valued"),
    observations: text("observations"),
    /** Supplier, customer, address, order and route as printed (ISSUED/VOIDED only). */
    snapshot: jsonb("snapshot"),
    createdByUserId: uuid("created_by_user_id")
      .notNull()
      .references(() => appUsers.id, { onDelete: "restrict" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    issuedAt: timestamp("issued_at", { withTimezone: true }),
    issuedByUserId: uuid("issued_by_user_id").references(() => appUsers.id, { onDelete: "restrict" }),
    voidedAt: timestamp("voided_at", { withTimezone: true }),
    voidedByUserId: uuid("voided_by_user_id").references(() => appUsers.id, { onDelete: "restrict" }),
    voidedReason: text("voided_reason"),
  },
  (table) => [
    uniqueIndex("delivery_notes_one_active_per_order").on(table.orderId).where(sql`${table.status} <> 'VOIDED'`),
    index("delivery_notes_order_idx").on(table.orderId, table.createdAt.desc()),
    check("delivery_notes_number_format", sql`${table.number} ~ '^ALB-[0-9]{4}-[0-9]{6,}$'`),
    check("delivery_notes_observations_length", sql`char_length(${table.observations}) <= 1000`),
    check("delivery_notes_void_reason_length", sql`char_length(${table.voidedReason}) between 1 and 500`),
    check(
      "delivery_notes_draft_shape",
      sql`${table.status} <> 'DRAFT' or (${table.number} is null and ${table.valued} is null and ${table.snapshot} is null and ${table.issuedAt} is null and ${table.voidedAt} is null)`,
    ),
    check(
      "delivery_notes_issued_shape",
      sql`${table.status} = 'DRAFT' or (${table.number} is not null and ${table.valued} is not null and ${table.snapshot} is not null and ${table.issuedAt} is not null and ${table.issuedByUserId} is not null)`,
    ),
    check(
      "delivery_notes_voided_shape",
      sql`(${table.status} = 'VOIDED') = (${table.voidedAt} is not null and ${table.voidedReason} is not null and ${table.voidedByUserId} is not null)`,
    ),
  ],
).enableRLS();

/**
 * Lines copy the order line (ADR-0009) and add what was delivered. Requested
 * quantity, delivered quantity and actual weight are independent (ADR-0019).
 */
export const deliveryNoteLines = pgTable(
  "delivery_note_lines",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    deliveryNoteId: uuid("delivery_note_id")
      .notNull()
      .references(() => deliveryNotes.id, { onDelete: "cascade" }),
    orderItemId: uuid("order_item_id")
      .notNull()
      .references(() => orderItems.id, { onDelete: "restrict" }),
    position: smallint("position").notNull(),
    productName: text("product_name").notNull(),
    sku: text("sku").notNull(),
    formatName: text("format_name").notNull(),
    unit: measurementUnit("unit").notNull(),
    decimals: smallint("decimals").notNull(),
    nominalWeightMilli: integer("nominal_weight_milli"),
    requestedMilli: integer("requested_milli").notNull(),
    deliveredMilli: integer("delivered_milli").notNull(),
    actualWeightMilli: integer("actual_weight_milli"),
    unitPriceCents: bigint("unit_price_cents", { mode: "bigint" }).notNull(),
    vatRateBp: integer("vat_rate_bp").notNull(),
  },
  (table) => [
    unique("delivery_note_lines_note_position_key").on(table.deliveryNoteId, table.position),
    unique("delivery_note_lines_note_item_key").on(table.deliveryNoteId, table.orderItemId),
    index("delivery_note_lines_order_item_idx").on(table.orderItemId),
    check("delivery_note_lines_requested_positive", sql`${table.requestedMilli} > 0`),
    check("delivery_note_lines_delivered_range", sql`${table.deliveredMilli} between 0 and 99999000`),
    check(
      "delivery_note_lines_actual_weight",
      sql`${table.actualWeightMilli} is null or (${table.actualWeightMilli} between 1 and 99999000 and ${table.nominalWeightMilli} is not null and ${table.deliveredMilli} > 0)`,
    ),
    check("delivery_note_lines_nominal_weight_positive", sql`${table.nominalWeightMilli} is null or ${table.nominalWeightMilli} > 0`),
    check("delivery_note_lines_price_positive", sql`${table.unitPriceCents} > 0`),
    check("delivery_note_lines_vat_rate_range", sql`${table.vatRateBp} between 0 and 10000`),
    check("delivery_note_lines_decimals_range", sql`${table.decimals} between 0 and 3`),
  ],
).enableRLS();
