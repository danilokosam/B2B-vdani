import { sql } from "drizzle-orm";
import { boolean, check, index, pgEnum, pgTable, primaryKey, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { appUsers } from "@/modules/identity/infrastructure/persistence/identity.schema";
import { priceLists } from "@/modules/pricing/infrastructure/persistence/pricing.schema";

export const customerStatus = pgEnum("customer_status", ["PENDING_APPROVAL", "ACTIVE", "REJECTED", "DEACTIVATED"]);
export const businessType = pgEnum("business_type", ["RESTAURANT", "BAKERY", "GROCERY", "RETAILER", "DISTRIBUTOR", "OTHER"]);

/** B2B customers. A registration is a customer in PENDING_APPROVAL. */
export const customers = pgTable(
  "customers",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    businessName: text("business_name").notNull(),
    taxId: text("tax_id").notNull().unique(),
    businessType: businessType("business_type").notNull(),
    contactName: text("contact_name").notNull(),
    email: text("email").notNull(),
    phone: text("phone").notNull(),
    billingAddressLine: text("billing_address_line").notNull(),
    billingCity: text("billing_city").notNull(),
    billingPostalCode: text("billing_postal_code").notNull(),
    billingProvince: text("billing_province").notNull(),
    estimatedOrderVolume: text("estimated_order_volume"),
    notes: text("notes"),
    status: customerStatus("status").notNull().default("PENDING_APPROVAL"),
    priceListId: uuid("price_list_id").references(() => priceLists.id, { onDelete: "restrict" }),
    approvedAt: timestamp("approved_at", { withTimezone: true }),
    approvedByUserId: uuid("approved_by_user_id").references(() => appUsers.id, { onDelete: "set null" }),
    rejectedAt: timestamp("rejected_at", { withTimezone: true }),
    rejectedByUserId: uuid("rejected_by_user_id").references(() => appUsers.id, { onDelete: "set null" }),
    rejectionReason: text("rejection_reason"),
    deactivatedAt: timestamp("deactivated_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("customers_status_idx").on(table.status),
    index("customers_created_at_idx").on(table.createdAt),
    check("customers_active_requires_price_list", sql`${table.status} <> 'ACTIVE' or ${table.priceListId} is not null`),
    check("customers_rejected_requires_reason", sql`${table.status} <> 'REJECTED' or ${table.rejectionReason} is not null`),
    check("customers_postal_code_format", sql`${table.billingPostalCode} ~ '^[0-9]{5}$'`),
  ],
).enableRLS();

/** Logins acting for a customer. A user belongs to at most one customer. */
export const customerUsers = pgTable(
  "customer_users",
  {
    customerId: uuid("customer_id")
      .notNull()
      .references(() => customers.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => appUsers.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.customerId, table.userId] }), uniqueIndex("customer_users_user_id_key").on(table.userId)],
).enableRLS();

/** Delivery addresses. The MVP uses one default address per customer; the table allows more. */
export const customerDeliveryAddresses = pgTable(
  "customer_delivery_addresses",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    customerId: uuid("customer_id")
      .notNull()
      .references(() => customers.id, { onDelete: "cascade" }),
    label: text("label").notNull().default("Principal"),
    addressLine: text("address_line").notNull(),
    city: text("city").notNull(),
    postalCode: text("postal_code").notNull(),
    province: text("province").notNull(),
    instructions: text("instructions"),
    isDefault: boolean("is_default").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("customer_delivery_addresses_customer_id_idx").on(table.customerId),
    uniqueIndex("customer_delivery_addresses_one_default").on(table.customerId).where(sql`${table.isDefault}`),
    check("customer_delivery_addresses_postal_code_format", sql`${table.postalCode} ~ '^[0-9]{5}$'`),
  ],
).enableRLS();
