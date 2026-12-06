import { pgEnum, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { authUsers } from "drizzle-orm/supabase";

export const userRole = pgEnum("user_role", ["ADMIN", "CUSTOMER"]);
export const userStatus = pgEnum("user_status", ["ACTIVE", "DISABLED"]);

/**
 * Application users. `id` is the Supabase Auth user id; deleting the auth user
 * removes the application user (used by registration compensation).
 * RLS policies: supabase/migrations/*_rls_identity_customers.sql.
 */
export const appUsers = pgTable("app_users", {
  id: uuid("id")
    .primaryKey()
    .references(() => authUsers.id, { onDelete: "cascade" }),
  email: text("email").notNull(),
  fullName: text("full_name").notNull(),
  role: userRole("role").notNull(),
  status: userStatus("status").notNull().default("ACTIVE"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}).enableRLS();
