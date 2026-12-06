import { sql } from "drizzle-orm";
import { boolean, check, index, integer, pgEnum, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { MEASUREMENT_UNITS } from "@/shared/kernel/quantity-rule";

export const measurementUnit = pgEnum("measurement_unit", MEASUREMENT_UNITS);

/**
 * Products. VAT in basis points (ADR-0007). Archived, never deleted, once
 * referenced (ADR-0009). RLS: supabase/migrations/*_rls_catalog_pricing.sql.
 */
export const products = pgTable(
  "products",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    sku: text("sku").notNull().unique(),
    name: text("name").notNull(),
    description: text("description"),
    vatRateBp: integer("vat_rate_bp").notNull(),
    isAvailable: boolean("is_available").notNull().default(true),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    check("products_vat_rate_bp_range", sql`${table.vatRateBp} between 0 and 10000`),
    check("products_sku_format", sql`${table.sku} ~ '^[A-Z0-9][A-Z0-9._-]{0,39}$'`),
    index("products_name_idx").on(table.name),
  ],
).enableRLS();

/**
 * Sellable formats. Checks mirror createQuantityRule (ADR-0008): quantities in
 * thousandths, step representable with the allowed decimals, minimum a
 * positive multiple of the step.
 */
export const productFormats = pgTable(
  "product_formats",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    productId: uuid("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "restrict" }),
    name: text("name").notNull(),
    unit: measurementUnit("unit").notNull(),
    decimals: integer("decimals").notNull(),
    minQuantityMilli: integer("min_quantity_milli").notNull(),
    stepMilli: integer("step_milli").notNull(),
    isAvailable: boolean("is_available").notNull().default(true),
    sortOrder: integer("sort_order").notNull().default(0),
    /** Optional nominal weight in kg (thousandths), countable units only (ADR-0019 §2). */
    nominalWeightMilli: integer("nominal_weight_milli"),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    check(
      "product_formats_nominal_weight",
      sql`${table.nominalWeightMilli} is null or (${table.nominalWeightMilli} between 1 and 1000000 and ${table.unit} in ('UNIT', 'PACKAGE', 'BOX'))`,
    ),
    index("product_formats_product_id_idx").on(table.productId),
    check("product_formats_decimals_range", sql`${table.decimals} between 0 and 3`),
    check("product_formats_step_positive", sql`${table.stepMilli} > 0`),
    check("product_formats_step_precision", sql`${table.stepMilli} % (power(10, 3 - ${table.decimals}))::integer = 0`),
    check(
      "product_formats_minimum_multiple_of_step",
      sql`${table.minQuantityMilli} > 0 and ${table.minQuantityMilli} % ${table.stepMilli} = 0`,
    ),
    check("product_formats_sort_order_range", sql`${table.sortOrder} between 0 and 999`),
  ],
).enableRLS();

/** Image metadata; the bytes live in the private Storage bucket `product-images`. */
export const productImages = pgTable(
  "product_images",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    productId: uuid("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    storageKey: text("storage_key").notNull().unique(),
    contentType: text("content_type").notNull(),
    altText: text("alt_text"),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("product_images_product_id_idx").on(table.productId),
    check("product_images_content_type", sql`${table.contentType} in ('image/jpeg', 'image/png', 'image/webp')`),
  ],
).enableRLS();
