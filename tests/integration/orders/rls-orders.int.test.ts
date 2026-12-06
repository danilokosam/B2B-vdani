import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { DatabaseHandle } from "@/shared/infrastructure/db/client";
import { withPrivilegedTransaction, withUserContext } from "@/shared/infrastructure/db/rls";
import { TestData } from "../support/fixtures";
import { createTestDatabase } from "../support/test-database";

/**
 * Cart, orders, settings and numbering on the real tables (ADR-0010, ADR-0017).
 * Raw SQL on purpose: proves the database refuses independently of the use
 * cases, which remain the first barrier.
 */
let handle: DatabaseHandle;
let data: TestData;
let customerA: { customerId: string; userId: string };
let customerB: { customerId: string; userId: string };
let pending: { customerId: string; userId: string };
let adminId: string;
let item: { productId: string; formatId: string };
let orderA: string;
let confirmedA: string;
let orderB: string;

type Row = Record<string, unknown>;
type Query = ReturnType<typeof sql>;

const rows = (userId: string, query: Query) =>
  withUserContext(handle.db, { userId }, async (tx) => (await tx.execute(query)) as unknown as Row[]);
const count = async (userId: string, query: Query) => (await rows(userId, query)).length;

const failure = async (work: Promise<unknown>): Promise<string> => {
  try {
    await work;
    return "no error";
  } catch (error) {
    const cause = (error as { cause?: { message?: string } }).cause;
    return cause?.message ?? String(error);
  }
};

const insertOrder = (userId: string, values: { customerId: string; placedBy: string; status?: string }) =>
  rows(
    userId,
    sql`insert into public.orders (order_number, customer_id, placed_by_user_id, status, requested_delivery_date,
          customer_business_name, customer_tax_id, delivery_address_line, delivery_city, delivery_postal_code,
          delivery_province, tax_base_cents, vat_total_cents, total_cents)
        values (${`PED-2099-${String(Math.floor(Math.random() * 1e9)).padStart(9, "0")}`}, ${values.customerId}, ${values.placedBy},
          ${values.status ?? "PENDING"}, '2099-01-05', 'X', 'B12345674', 'C', 'M', '28001', 'M', 100, 10, 110)
        returning id`,
  );

beforeAll(async () => {
  handle = createTestDatabase(2);
  data = new TestData(handle.db);
  const list = await data.priceList();
  customerA = await data.activeCustomer(list);
  customerB = await data.activeCustomer(list);
  pending = await data.customer();
  adminId = await data.admin();
  const productId = await data.product();
  item = { productId, formatId: await data.format(productId) };
  orderA = await data.order(customerA, item);
  confirmedA = await data.order(customerA, item, { status: "CONFIRMED" });
  orderB = await data.order(customerB, item);
});

afterAll(async () => {
  await data.cleanup();
  await handle.close();
});

describe("RLS: carts", () => {
  it("an active customer manages only their own cart", async () => {
    await rows(customerA.userId, sql`insert into public.carts (customer_id) values (${customerA.customerId})`);
    await rows(
      customerA.userId,
      sql`insert into public.cart_items (customer_id, product_format_id, quantity_milli) values (${customerA.customerId}, ${item.formatId}, 1000)`,
    );
    expect(await count(customerA.userId, sql`select 1 from public.cart_items where customer_id = ${customerA.customerId}`)).toBe(1);
    expect(await count(customerB.userId, sql`select 1 from public.cart_items where customer_id = ${customerA.customerId}`)).toBe(0);
    expect(await failure(rows(customerB.userId, sql`insert into public.carts (customer_id) values (${customerA.customerId})`))).toMatch(
      /row-level security/,
    );
    const deleted = await rows(customerB.userId, sql`delete from public.cart_items where customer_id = ${customerA.customerId} returning 1`);
    expect(deleted).toHaveLength(0);
  });

  it("a customer who is not active cannot create a cart", async () => {
    expect(await failure(rows(pending.userId, sql`insert into public.carts (customer_id) values (${pending.customerId})`))).toMatch(
      /row-level security/,
    );
  });
});

describe("RLS: orders", () => {
  it("customers read only their own orders, items and history; admins read all", async () => {
    const ids = sql`(${orderA}, ${confirmedA}, ${orderB})`;
    expect((await rows(customerA.userId, sql`select id from public.orders where id in ${ids} order by id`)).length).toBe(2);
    expect(await count(customerB.userId, sql`select 1 from public.orders where id in ${ids}`)).toBe(1);
    expect(await count(customerB.userId, sql`select 1 from public.order_items where order_id = ${orderA}`)).toBe(0);
    expect(await count(customerB.userId, sql`select 1 from public.order_status_history where order_id = ${orderA}`)).toBe(0);
    expect(await count(adminId, sql`select 1 from public.orders where id in ${ids}`)).toBe(3);
    expect(await count(pending.userId, sql`select 1 from public.orders where id in ${ids}`)).toBe(0);
  });

  it("a customer can place only their own PENDING orders, as themselves", async () => {
    expect(await insertOrder(customerA.userId, { customerId: customerA.customerId, placedBy: customerA.userId })).toHaveLength(1);
    // Thunks: each attempt starts only when awaited, so no rejection goes unhandled.
    const refused = [
      () => insertOrder(customerA.userId, { customerId: customerB.customerId, placedBy: customerA.userId }),
      () => insertOrder(customerA.userId, { customerId: customerA.customerId, placedBy: customerB.userId }),
      () => insertOrder(customerA.userId, { customerId: customerA.customerId, placedBy: customerA.userId, status: "CONFIRMED" }),
      () => insertOrder(pending.userId, { customerId: pending.customerId, placedBy: pending.userId }),
    ];
    for (const attempt of refused) expect(await failure(attempt())).toMatch(/row-level security/);
  });

  it("a customer may only move their own PENDING order to CANCELLED, changing nothing else", async () => {
    expect(await failure(rows(customerA.userId, sql`update public.orders set status = 'CONFIRMED' where id = ${orderA}`))).toMatch(
      /not allowed/,
    );
    expect(await failure(rows(customerA.userId, sql`update public.orders set total_cents = 1, tax_base_cents = 1, vat_total_cents = 0 where id = ${orderA}`))).toMatch(
      /cannot be changed/,
    );
    expect(await failure(rows(customerA.userId, sql`update public.orders set status = 'CANCELLED' where id = ${confirmedA}`))).toMatch(
      /not allowed/,
    );
    expect(await rows(customerB.userId, sql`update public.orders set status = 'CANCELLED' where id = ${orderA} returning id`)).toHaveLength(0);
    expect(await rows(customerA.userId, sql`update public.orders set status = 'CANCELLED' where id = ${orderA} returning id`)).toHaveLength(1);
  });

  it("nobody can rewrite an order's snapshot, not even an admin", async () => {
    expect(await rows(adminId, sql`update public.orders set status = 'PREPARING' where id = ${confirmedA} returning id`)).toHaveLength(1);
    expect(await failure(rows(adminId, sql`update public.orders set customer_business_name = 'Otro' where id = ${confirmedA}`))).toMatch(
      /cannot be changed/,
    );
  });

  it("order items are immutable and only added to the customer's own PENDING orders", async () => {
    const insertItem = (userId: string, orderId: string) =>
      rows(
        userId,
        sql`insert into public.order_items (order_id, product_id, product_format_id, product_name, sku, format_name, unit,
              decimals, quantity_milli, unit_price_cents, vat_rate_bp, line_net_cents, position)
            values (${orderId}, ${item.productId}, ${item.formatId}, 'P', 'S', 'F', 'PACKAGE', 0, 1000, 100, 1000, 100, 9)`,
      );
    expect(await failure(insertItem(customerA.userId, orderB))).toMatch(/row-level security/);
    expect(await failure(insertItem(customerA.userId, confirmedA))).toMatch(/row-level security/);
    expect(await failure(rows(customerA.userId, sql`update public.order_items set unit_price_cents = 1 where order_id = ${orderA}`))).toMatch(
      /permission denied/,
    );
    expect(await failure(rows(adminId, sql`delete from public.order_items where order_id = ${orderA}`))).toMatch(/permission denied/);
  });

  it("customers write history only for their own cancellations, as themselves", async () => {
    const history = (userId: string, orderId: string, to: string, role: string, by: string) =>
      rows(
        userId,
        sql`insert into public.order_status_history (order_id, from_status, to_status, changed_by_user_id, changed_by_role)
            values (${orderId}, 'PENDING', ${to}, ${by}, ${role})`,
      );
    expect(await history(customerA.userId, orderA, "CANCELLED", "CUSTOMER", customerA.userId)).toBeDefined();
    for (const attempt of [
      () => history(customerA.userId, orderA, "CONFIRMED", "CUSTOMER", customerA.userId),
      () => history(customerA.userId, orderA, "CANCELLED", "ADMIN", customerA.userId),
      () => history(customerA.userId, orderB, "CANCELLED", "CUSTOMER", customerA.userId),
      () => history(customerA.userId, orderA, "CANCELLED", "CUSTOMER", customerB.userId),
    ]) {
      expect(await failure(attempt())).toMatch(/row-level security/);
    }
    expect(await failure(rows(customerA.userId, sql`delete from public.order_status_history where order_id = ${orderA}`))).toMatch(
      /permission denied/,
    );
  });
});

describe("RLS: document numbers", () => {
  const next = (userId: string, series: string) =>
    rows(userId, sql`select app.next_document_number(${series}, 2098) as value`).then((r) => Number(r[0]?.value));

  it("hands out increasing numbers per series and year", async () => {
    const first = await next(customerA.userId, "PED");
    expect(await next(customerB.userId, "PED")).toBe(first + 1);
    expect(await next(adminId, "ALB")).toBeGreaterThan(0);
  });

  it("refuses other series to customers, and everything to non-active customers", async () => {
    expect(await failure(next(customerA.userId, "ALB"))).toMatch(/not allowed/);
    expect(await failure(next(pending.userId, "PED"))).toMatch(/not allowed/);
    expect(await failure(rows(adminId, sql`select * from public.document_counters`))).toMatch(/permission denied/);
  });
});

describe("RLS: delivery settings", () => {
  it("active customers and admins read them; only admins change them", async () => {
    expect(await count(customerA.userId, sql`select 1 from public.delivery_settings`)).toBe(1);
    expect(await count(pending.userId, sql`select 1 from public.delivery_settings`)).toBe(0);
    expect(await rows(customerA.userId, sql`update public.delivery_settings set lead_days = 0 returning 1`)).toHaveLength(0);
    expect(await rows(adminId, sql`update public.delivery_settings set updated_at = now() returning 1`)).toHaveLength(1);
    expect(
      await failure(rows(customerA.userId, sql`insert into public.delivery_blackout_dates (date, reason) values ('2099-12-25', 'x')`)),
    ).toMatch(/row-level security/);
  });
});

describe("RLS: anonymous role", () => {
  it("has no privileges on ordering tables or the numbering function", async () => {
    const tables = ["carts", "cart_items", "orders", "order_items", "order_status_history", "delivery_settings", "delivery_blackout_dates", "document_counters"];
    for (const table of tables) {
      const message = await failure(
        withPrivilegedTransaction(handle.db, async (tx) => {
          await tx.execute(sql`set local role anon`);
          await tx.execute(sql.raw(`select 1 from public.${table}`));
        }),
      );
      expect(message, table).toMatch(/permission denied/);
    }
    const fn = await failure(
      withPrivilegedTransaction(handle.db, async (tx) => {
        await tx.execute(sql`set local role anon`);
        await tx.execute(sql`select app.next_document_number('PED', 2098)`);
      }),
    );
    expect(fn).toMatch(/permission denied/);
  });
});
