import { sql } from "drizzle-orm";
import { boolean, check, pgEnum, pgTable, smallint, text, timestamp } from "drizzle-orm/pg-core";

/**
 * Table definitions may not import the domain (ARCHITECTURE.md), so the modes
 * are repeated here; company.schema.test.ts keeps both lists equal.
 */
export const priceDisplayMode = pgEnum("price_display_mode", ["NET_PLUS_VAT", "VAT_INCLUSIVE"]);

/**
 * The supplier's data and presentation defaults (ADR-0019 §5): a single row,
 * inserted empty by the migration and filled in by admins. Issued delivery
 * notes copy what they print, so editing this row never changes them.
 */
export const companySettings = pgTable(
  "company_settings",
  {
    id: smallint("id").primaryKey().default(1),
    legalName: text("legal_name"),
    commercialName: text("commercial_name"),
    taxId: text("tax_id"),
    fiscalAddressLine: text("fiscal_address_line"),
    fiscalPostalCode: text("fiscal_postal_code"),
    fiscalCity: text("fiscal_city"),
    fiscalProvince: text("fiscal_province"),
    phone: text("phone"),
    email: text("email"),
    logoStorageKey: text("logo_storage_key"),
    mercantileRegistry: text("mercantile_registry"),
    sanitaryRegistryNumber: text("sanitary_registry_number"),
    deliveryNoteLegalText: text("delivery_note_legal_text"),
    priceDisplayMode: priceDisplayMode("price_display_mode").notNull().default("NET_PLUS_VAT"),
    defaultDeliveryNoteValued: boolean("default_delivery_note_valued").notNull().default(false),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    check("company_settings_single_row", sql`${table.id} = 1`),
    check("company_settings_postal_code", sql`${table.fiscalPostalCode} ~ '^[0-9]{5}$'`),
    check("company_settings_legal_text_length", sql`char_length(${table.deliveryNoteLegalText}) <= 1000`),
    check("company_settings_logo_key", sql`${table.logoStorageKey} ~ '^company/logo-[0-9a-f-]{36}$'`),
  ],
).enableRLS();
