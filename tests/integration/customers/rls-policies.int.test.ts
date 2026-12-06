import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { DrizzleCustomerRepository } from "@/modules/customers/infrastructure/drizzle-customer-repository";
import type { DatabaseHandle } from "@/shared/infrastructure/db/client";
import { withPrivilegedTransaction, withUserContext } from "@/shared/infrastructure/db/rls";
import { TestData } from "../support/fixtures";
import { createTestDatabase } from "../support/test-database";

/**
 * Cross-customer isolation on the real tables (mandatory per SECURITY.md).
 * Queries are raw SQL on purpose: they prove the database itself refuses,
 * independently of repository code and use-case authorization.
 */
let handle: DatabaseHandle;
let data: TestData;
let a: { customerId: string; userId: string; taxId: string };
let b: { customerId: string; userId: string; taxId: string };
let adminId: string;

type Row = Record<string, unknown>;

const asUser = <T>(userId: string, work: Parameters<typeof withUserContext<T>>[2]) =>
  withUserContext(handle.db, { userId }, work);

const count = async (userId: string, query: ReturnType<typeof sql>): Promise<number> =>
  asUser(userId, async (tx) => ((await tx.execute(query)) as unknown as Row[]).length);

beforeAll(async () => {
  handle = createTestDatabase(2);
  data = new TestData(handle.db);
  a = await data.customer();
  b = await data.customer();
  adminId = await data.admin();
});

afterAll(async () => {
  await data.cleanup();
  await handle.close();
});

describe("RLS: customer isolation", () => {
  it("a customer sees only its own customer row", async () => {
    expect(await count(a.userId, sql`select id from public.customers where id = ${b.customerId}`)).toBe(0);
    expect(await count(a.userId, sql`select id from public.customers`)).toBe(1);
  });

  it("a customer sees only its own user link, delivery addresses and user record", async () => {
    expect(await count(a.userId, sql`select * from public.customer_users where customer_id = ${b.customerId}`)).toBe(0);
    expect(await count(a.userId, sql`select * from public.customer_delivery_addresses where customer_id = ${b.customerId}`)).toBe(0);
    expect(await count(a.userId, sql`select * from public.app_users where id = ${b.userId}`)).toBe(0);
  });

  it("a customer cannot update another customer", async () => {
    const updated = await asUser(a.userId, async (tx) =>
      (await tx.execute(sql`update public.customers set phone = '000' where id = ${b.customerId} returning id`)) as unknown as Row[],
    );
    expect(updated).toHaveLength(0);
    const addresses = await asUser(a.userId, async (tx) =>
      (await tx.execute(
        sql`update public.customer_delivery_addresses set city = 'Hacked' where customer_id = ${b.customerId} returning id`,
      )) as unknown as Row[],
    );
    expect(addresses).toHaveLength(0);
  });

  it("a customer cannot insert an address for another customer", async () => {
    await expect(
      asUser(a.userId, (tx) =>
        tx.execute(sql`insert into public.customer_delivery_addresses (customer_id, address_line, city, postal_code, province, is_default)
                       values (${b.customerId}, 'x', 'x', '28001', 'x', false)`),
      ),
    ).rejects.toThrow();
  });

  it("a customer cannot change protected columns of its own row", async () => {
    for (const assignment of [
      sql`status = 'ACTIVE'`,
      sql`business_name = 'Hacked'`,
      sql`tax_id = '12345678Z'`,
      sql`notes = 'x'`,
    ]) {
      await expect(
        asUser(a.userId, (tx) => tx.execute(sql`update public.customers set ${assignment} where id = ${a.customerId}`)),
      ).rejects.toThrow();
    }
  });

  it("a customer can change its own contact name and phone", async () => {
    const updated = await asUser(a.userId, async (tx) =>
      (await tx.execute(
        sql`update public.customers set contact_name = 'Ok', phone = '+34 611 111 111' where id = ${a.customerId} returning id`,
      )) as unknown as Row[],
    );
    expect(updated).toHaveLength(1);
  });

  it("a customer cannot read the internal notes of another customer through any table", async () => {
    await withPrivilegedTransaction(handle.db, (tx) =>
      tx.execute(sql`update public.customers set notes = 'secreto' where id = ${b.customerId}`),
    );
    expect(await count(a.userId, sql`select notes from public.customers where notes = 'secreto'`)).toBe(0);
  });

  it("a customer cannot insert customers or user links", async () => {
    await expect(
      asUser(a.userId, (tx) => tx.execute(sql`insert into public.customer_users (customer_id, user_id) values (${b.customerId}, ${a.userId})`)),
    ).rejects.toThrow();
  });
});

describe("RLS: administrators", () => {
  it("an admin sees and updates any customer", async () => {
    expect(await count(adminId, sql`select id from public.customers where id in (${a.customerId}, ${b.customerId})`)).toBe(2);
    const updated = await asUser(adminId, async (tx) =>
      (await tx.execute(sql`update public.customers set notes = 'revisado' where id = ${b.customerId} returning id`)) as unknown as Row[],
    );
    expect(updated).toHaveLength(1);
  });

  it("a disabled admin loses admin access", async () => {
    const disabled = await data.admin();
    await withPrivilegedTransaction(handle.db, (tx) => tx.execute(sql`update public.app_users set status = 'DISABLED' where id = ${disabled}`));
    expect(await count(disabled, sql`select id from public.customers where id = ${a.customerId}`)).toBe(0);
  });
});

describe("RLS: anonymous role", () => {
  it("has no privileges on application tables", async () => {
    for (const table of ["customers", "customer_users", "customer_delivery_addresses", "app_users", "price_lists"]) {
      const failure = await handle.db
        .transaction(async (tx) => {
          await tx.execute(sql`set local role anon`);
          await tx.execute(sql.raw(`select 1 from public.${table} limit 1`));
        })
        .then(
          () => null,
          (error: unknown) => error,
        );
      // Drizzle wraps the driver error; the Postgres message is in `cause`.
      const cause = (failure as { cause?: { message?: string } } | null)?.cause;
      expect(cause?.message, table).toMatch(/permission denied/);
    }
  });
});

describe("repository reads respect RLS", () => {
  it("findById returns null for another customer's id", async () => {
    const repo = new DrizzleCustomerRepository(handle.db);
    expect(await repo.findById({ userId: a.userId }, b.customerId)).toBeNull();
  });
});
