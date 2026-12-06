import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import type { Database } from "@/shared/infrastructure/db/client";
import { DrizzleCustomerRepository } from "@/modules/customers/infrastructure/drizzle-customer-repository";
import { DrizzleUserRepository } from "@/modules/identity/infrastructure/drizzle-user-repository";

const NIF_LETTERS = "TRWAGMYFPDXBNJZSQVHLCKE";

/** Random but valid NIF, so parallel runs never collide on the unique tax id. */
export function randomNif(): string {
  const digits = String(Math.floor(Math.random() * 100_000_000)).padStart(8, "0");
  return digits + NIF_LETTERS[Number(digits) % 23];
}

export const uniqueEmail = (prefix: string) => `${prefix}-${randomUUID().slice(0, 8)}@test.local`;

/**
 * Tracks everything a test file creates so it can be removed afterwards.
 * Deleting auth users cascades to app_users and customer_users.
 */
export class TestData {
  private readonly userIds: string[] = [];
  private readonly customerIds: string[] = [];

  constructor(private readonly db: Database) {}

  /** Inserts a minimal Supabase Auth user (tests bypass the Auth API on purpose). */
  async authUser(email = uniqueEmail("user")): Promise<string> {
    const id = randomUUID();
    await this.db.execute(sql`
      insert into auth.users (id, instance_id, aud, role, email, created_at, updated_at)
      values (${id}, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', ${email}, now(), now())`);
    this.userIds.push(id);
    return id;
  }

  async admin(): Promise<string> {
    const email = uniqueEmail("admin");
    const id = await this.authUser(email);
    await new DrizzleUserRepository(this.db).create({ id, email, fullName: "Test Admin", role: "ADMIN" });
    return id;
  }

  /** A registered customer (PENDING_APPROVAL) with its login. */
  async customer(overrides: { businessName?: string } = {}): Promise<{ customerId: string; userId: string; taxId: string }> {
    const email = uniqueEmail("customer");
    const userId = await this.authUser(email);
    await new DrizzleUserRepository(this.db).create({ id: userId, email, fullName: "Test Contact", role: "CUSTOMER" });
    const taxId = randomNif();
    const { customerId } = await new DrizzleCustomerRepository(this.db).createRegistration({
      userId,
      businessName: overrides.businessName ?? `Negocio ${randomUUID().slice(0, 6)}`,
      taxId,
      businessType: "RESTAURANT",
      contactName: "Test Contact",
      email,
      phone: "+34 600 000 000",
      billingAddress: { line: "Calle Mayor 1", city: "Madrid", postalCode: "28001", province: "Madrid" },
      deliveryAddress: { line: "Calle Mayor 1", city: "Madrid", postalCode: "28001", province: "Madrid", instructions: null },
      estimatedOrderVolume: null,
    });
    this.customerIds.push(customerId);
    return { customerId, userId, taxId };
  }

  async defaultPriceListId(): Promise<string> {
    const rows = (await this.db.execute(sql`select id from public.price_lists where name = 'Tarifa general'`)) as unknown as {
      id: string;
    }[];
    const id = rows[0]?.id;
    if (!id) throw new Error("Default price list missing: run `pnpm db:reset`");
    return id;
  }

  async cleanup(): Promise<void> {
    if (this.customerIds.length > 0) {
      await this.db.execute(sql`delete from public.customers where id in ${this.customerIds}`);
    }
    if (this.userIds.length > 0) {
      await this.db.execute(sql`delete from auth.users where id in ${this.userIds}`);
    }
  }
}
