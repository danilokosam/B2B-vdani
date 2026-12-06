import { sql } from "drizzle-orm";
import { bigint, check, index, pgTable, primaryKey, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { productFormats } from "@/modules/catalog/infrastructure/persistence/catalog.schema";

/** Price lists. Archived, never deleted, so customers and history keep their reference. */
export const priceLists = pgTable(
  "price_lists",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull().unique(),
    description: text("description"),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  // "Restauración" and "restauración" would confuse admins: names are unique case-insensitively.
  (table) => [uniqueIndex("price_lists_name_lower_key").on(sql`lower(${table.name})`)],
).enableRLS();

/**
 * Net unit price (cents, VAT excluded, ADR-0007) of a format in a list. A
 * missing row means the format is not offered to customers of that list.
 */
export const priceListItems = pgTable(
  "price_list_items",
  {
    priceListId: uuid("price_list_id")
      .notNull()
      .references(() => priceLists.id, { onDelete: "restrict" }),
    productFormatId: uuid("product_format_id")
      .notNull()
      .references(() => productFormats.id, { onDelete: "restrict" }),
    unitPriceCents: bigint("unit_price_cents", { mode: "bigint" }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.priceListId, table.productFormatId] }),
    index("price_list_items_product_format_id_idx").on(table.productFormatId),
    check("price_list_items_price_positive", sql`${table.unitPriceCents} > 0`),
  ],
).enableRLS();
