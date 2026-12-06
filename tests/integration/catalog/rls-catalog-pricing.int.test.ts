import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { DatabaseHandle } from "@/shared/infrastructure/db/client";
import { withPrivilegedTransaction, withUserContext } from "@/shared/infrastructure/db/rls";
import { TestData } from "../support/fixtures";
import { createTestDatabase } from "../support/test-database";

/**
 * Catalog and price visibility on the real tables (ADR-0016). Raw SQL on
 * purpose: proves the database refuses independently of application code.
 */
let handle: DatabaseHandle;
let data: TestData;
let listA: string;
let listB: string;
let customerA: { customerId: string; userId: string };
let customerB: { customerId: string; userId: string };
let pending: { customerId: string; userId: string };
let deactivated: { customerId: string; userId: string };
let adminId: string;
let visibleProduct: string;
let visibleFormat: string;
let archivedFormat: string;
let archivedProduct: string;
let formatOfArchivedProduct: string;

type Row = Record<string, unknown>;

const rows = (userId: string, query: ReturnType<typeof sql>) =>
  withUserContext(handle.db, { userId }, async (tx) => (await tx.execute(query)) as unknown as Row[]);

const count = async (userId: string, query: ReturnType<typeof sql>) => (await rows(userId, query)).length;

const failure = async (work: Promise<unknown>): Promise<string> => {
  try {
    await work;
    return "no error";
  } catch (error) {
    const cause = (error as { cause?: { message?: string } }).cause;
    return cause?.message ?? String(error);
  }
};

beforeAll(async () => {
  handle = createTestDatabase(2);
  data = new TestData(handle.db);
  listA = await data.priceList();
  listB = await data.priceList();
  customerA = await data.activeCustomer(listA);
  customerB = await data.activeCustomer(listB);
  pending = await data.customer();
  deactivated = await data.activeCustomer(listA);
  await data.setCustomerStatus(deactivated.customerId, "DEACTIVATED");
  adminId = await data.admin();

  visibleProduct = await data.product();
  visibleFormat = await data.format(visibleProduct);
  archivedFormat = await data.format(visibleProduct, { archived: true });
  await data.image(visibleProduct);
  archivedProduct = await data.product({ archived: true });
  formatOfArchivedProduct = await data.format(archivedProduct);
  await data.image(archivedProduct);

  await data.price(listA, visibleFormat, 1000);
  await data.price(listB, visibleFormat, 2000);
});

afterAll(async () => {
  await data.cleanup();
  await handle.close();
});

describe("RLS: catalog visibility", () => {
  it("an active customer sees non-archived products, formats and their images only", async () => {
    const products = await rows(customerA.userId, sql`select id from public.products where id in (${visibleProduct}, ${archivedProduct})`);
    expect(products.map((r) => r.id)).toEqual([visibleProduct]);
    const formats = await rows(
      customerA.userId,
      sql`select id from public.product_formats where id in (${visibleFormat}, ${archivedFormat}, ${formatOfArchivedProduct})`,
    );
    expect(formats.map((r) => r.id)).toEqual([visibleFormat]);
    expect(await count(customerA.userId, sql`select id from public.product_images where product_id = ${visibleProduct}`)).toBe(1);
    expect(await count(customerA.userId, sql`select id from public.product_images where product_id = ${archivedProduct}`)).toBe(0);
  });

  it("pending and deactivated customers see no catalog at all", async () => {
    for (const user of [pending.userId, deactivated.userId]) {
      expect(await count(user, sql`select id from public.products where id = ${visibleProduct}`)).toBe(0);
      expect(await count(user, sql`select id from public.product_formats where id = ${visibleFormat}`)).toBe(0);
      expect(await count(user, sql`select id from public.product_images where product_id = ${visibleProduct}`)).toBe(0);
    }
  });

  it("an admin sees archived rows too", async () => {
    expect(await count(adminId, sql`select id from public.products where id in (${visibleProduct}, ${archivedProduct})`)).toBe(2);
    expect(await count(adminId, sql`select id from public.product_formats where product_id = ${visibleProduct}`)).toBe(2);
  });

  it("customers cannot write the catalog", async () => {
    const updated = await rows(customerA.userId, sql`update public.products set name = 'Hacked' where id = ${visibleProduct} returning id`);
    expect(updated).toHaveLength(0);
    expect(
      await failure(rows(customerA.userId, sql`insert into public.products (sku, name, vat_rate_bp) values ('HACK-1', 'x', 0)`)),
    ).toMatch(/row-level security/);
    const deleted = await rows(customerA.userId, sql`delete from public.product_images where product_id = ${visibleProduct} returning id`);
    expect(deleted).toHaveLength(0);
  });
});

describe("RLS: price visibility", () => {
  it("a customer sees only the prices of its own list", async () => {
    const pricesA = await rows(customerA.userId, sql`select unit_price_cents from public.price_list_items where product_format_id = ${visibleFormat}`);
    expect(pricesA.map((r) => String(r.unit_price_cents))).toEqual(["1000"]);
    const pricesB = await rows(customerB.userId, sql`select unit_price_cents from public.price_list_items where product_format_id = ${visibleFormat}`);
    expect(pricesB.map((r) => String(r.unit_price_cents))).toEqual(["2000"]);
    expect(await count(customerA.userId, sql`select 1 from public.price_list_items where price_list_id = ${listB}`)).toBe(0);
  });

  it("pending and deactivated customers see no prices", async () => {
    expect(await count(pending.userId, sql`select 1 from public.price_list_items`)).toBe(0);
    expect(await count(deactivated.userId, sql`select 1 from public.price_list_items where price_list_id = ${listA}`)).toBe(0);
  });

  it("customers cannot change prices or price lists", async () => {
    const updated = await rows(customerA.userId, sql`update public.price_list_items set unit_price_cents = 1 where price_list_id = ${listA} returning 1`);
    expect(updated).toHaveLength(0);
    expect(
      await failure(rows(customerA.userId, sql`insert into public.price_lists (name) values ('Hacked list')`)),
    ).toMatch(/row-level security/);
    const renamed = await rows(customerA.userId, sql`update public.price_lists set name = 'x' where id = ${listA} returning id`);
    expect(renamed).toHaveLength(0);
  });

  it("an admin sees and edits every list", async () => {
    expect(await count(adminId, sql`select 1 from public.price_list_items where product_format_id = ${visibleFormat}`)).toBe(2);
    const updated = await rows(adminId, sql`update public.price_list_items set unit_price_cents = 1100 where price_list_id = ${listA} returning 1`);
    expect(updated).toHaveLength(1);
  });
});

describe("RLS: anonymous role", () => {
  it("has no privileges on catalog and pricing tables", async () => {
    for (const table of ["products", "product_formats", "product_images", "price_list_items"]) {
      const message = await failure(
        withPrivilegedTransaction(handle.db, async (tx) => {
          await tx.execute(sql`set local role anon`);
          await tx.execute(sql.raw(`select 1 from public.${table}`));
        }),
      );
      expect(message).toMatch(/permission denied/);
    }
  });
});
