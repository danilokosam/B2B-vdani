import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { DatabaseHandle } from "@/shared/infrastructure/db/client";
import { withPrivilegedTransaction, withUserContext } from "@/shared/infrastructure/db/rls";
import { TestData } from "../support/fixtures";
import { createTestDatabase } from "../support/test-database";

/**
 * Company settings, routes and delivery notes on the real tables (ADR-0019,
 * ADR-0020). Raw SQL on purpose: proves the database refuses independently of
 * the use cases.
 */
let handle: DatabaseHandle;
let data: TestData;
let customer: { customerId: string; userId: string };
let pending: { customerId: string; userId: string };
let adminId: string;
let item: { productId: string; formatId: string };

type Row = Record<string, unknown>;
type Query = ReturnType<typeof sql>;

const rows = (userId: string, query: Query) =>
  withUserContext(handle.db, { userId }, async (tx) => (await tx.execute(query)) as unknown as Row[]);
const count = async (userId: string, query: Query) => (await rows(userId, query)).length;
const privileged = (query: Query) => withPrivilegedTransaction(handle.db, async (tx) => (await tx.execute(query)) as unknown as Row[]);

const failure = async (work: Promise<unknown>): Promise<string> => {
  try {
    await work;
    return "no error";
  } catch (error) {
    const cause = (error as { cause?: { message?: string } }).cause;
    return cause?.message ?? String(error);
  }
};

const SNAPSHOT = JSON.stringify({ supplier: { legalName: "X" } });
const number = () => `ALB-2095-${String(Math.floor(Math.random() * 1e9)).padStart(9, "0")}`;

/** A draft note with one line, created by the admin. */
async function draft(): Promise<{ noteId: string; lineId: string; orderId: string }> {
  const orderId = await data.order(customer, item, { status: "PREPARING" });
  const [note] = await rows(adminId, sql`
    insert into public.delivery_notes (order_id, created_by_user_id) values (${orderId}, ${adminId}) returning id`);
  const noteId = String(note?.id);
  const [line] = await rows(adminId, sql`
    insert into public.delivery_note_lines (delivery_note_id, order_item_id, position, product_name, sku, format_name, unit,
      decimals, nominal_weight_milli, requested_milli, delivered_milli, unit_price_cents, vat_rate_bp)
    select ${noteId}, id, 1, 'Chorizo', 'SKU', 'Paquete', 'PACKAGE', 0, 500, 1000, 1000, 1000, 1000
    from public.order_items where order_id = ${orderId}
    returning id`);
  return { noteId, lineId: String(line?.id), orderId };
}

const issue = (noteId: string) =>
  rows(adminId, sql`
    update public.delivery_notes
    set status = 'ISSUED', number = ${number()}, valued = true, snapshot = ${SNAPSHOT}::jsonb, issued_at = now(), issued_by_user_id = ${adminId}
    where id = ${noteId} returning id`);

beforeAll(async () => {
  handle = createTestDatabase(2);
  data = new TestData(handle.db);
  const list = await data.priceList();
  customer = await data.activeCustomer(list);
  pending = await data.customer();
  adminId = await data.admin();
  const productId = await data.product();
  item = { productId, formatId: await data.format(productId) };
});

afterAll(async () => {
  await data.cleanup();
  await handle.close();
});

describe("RLS: company settings", () => {
  it("are read by admins and active customers, and written only by admins", async () => {
    expect(await count(adminId, sql`select 1 from public.company_settings`)).toBe(1);
    expect(await count(customer.userId, sql`select 1 from public.company_settings`)).toBe(1);
    expect(await count(pending.userId, sql`select 1 from public.company_settings`)).toBe(0);
    expect(await count(customer.userId, sql`update public.company_settings set legal_name = 'Hack' returning 1`)).toBe(0);
    expect(await count(adminId, sql`update public.company_settings set updated_at = now() returning 1`)).toBe(1);
    expect(await failure(rows(adminId, sql`insert into public.company_settings (id) values (2)`))).toMatch(/permission denied/);
    expect(await failure(rows(adminId, sql`delete from public.company_settings`))).toMatch(/permission denied/);
  });
});

describe("RLS: routes", () => {
  it("are managed only by admins and never deleted by the application role", async () => {
    const [route] = await rows(adminId, sql`insert into public.delivery_routes (name) values (${`R ${Math.random()}`}) returning id`);
    data.trackRoute(String(route?.id));
    await rows(adminId, sql`insert into public.delivery_route_customers (customer_id, route_id) values (${customer.customerId}, ${route?.id})`);
    expect(await count(customer.userId, sql`select 1 from public.delivery_routes`)).toBe(0);
    expect(await count(customer.userId, sql`select 1 from public.delivery_route_customers`)).toBe(0);
    expect(await failure(rows(customer.userId, sql`insert into public.delivery_routes (name) values ('Mía')`))).toMatch(/row-level security/);
    expect(await failure(rows(adminId, sql`delete from public.delivery_routes where id = ${route?.id}`))).toMatch(/permission denied/);
    expect(await count(adminId, sql`delete from public.delivery_route_customers where customer_id = ${customer.customerId} returning 1`)).toBe(1);
  });
});

describe("RLS: delivery notes", () => {
  it("are invisible to customers, who cannot create them or number them", async () => {
    const { noteId, orderId } = await draft();
    expect(await count(customer.userId, sql`select 1 from public.delivery_notes where id = ${noteId}`)).toBe(0);
    expect(await count(customer.userId, sql`select 1 from public.delivery_note_lines where delivery_note_id = ${noteId}`)).toBe(0);
    expect(
      await failure(rows(customer.userId, sql`insert into public.delivery_notes (order_id, created_by_user_id) values (${orderId}, ${customer.userId})`)),
    ).toMatch(/row-level security/);
    expect(await failure(rows(customer.userId, sql`select app.next_document_number('ALB', 2095)`))).toMatch(/not allowed/);
  });

  it("allow one draft or issued note per order", async () => {
    const { orderId } = await draft();
    expect(await failure(rows(adminId, sql`insert into public.delivery_notes (order_id, created_by_user_id) values (${orderId}, ${adminId})`))).toMatch(
      /delivery_notes_one_active_per_order/,
    );
  });

  it("let drafts change and be deleted, but freeze issued notes and their lines for every role", async () => {
    const { noteId, lineId } = await draft();
    expect(await count(adminId, sql`update public.delivery_note_lines set delivered_milli = 0 where id = ${lineId} returning 1`)).toBe(1);
    expect(await failure(rows(adminId, sql`update public.delivery_note_lines set unit_price_cents = 1 where id = ${lineId}`))).toMatch(
      /Only delivered quantity/,
    );
    await rows(adminId, sql`update public.delivery_note_lines set delivered_milli = 1000 where id = ${lineId}`);
    await issue(noteId);

    expect(await failure(rows(adminId, sql`update public.delivery_notes set observations = 'x' where id = ${noteId}`))).toMatch(/cannot be changed/);
    expect(await failure(privileged(sql`update public.delivery_notes set valued = false where id = ${noteId}`))).toMatch(/cannot be changed/);
    expect(await failure(privileged(sql`update public.delivery_note_lines set delivered_milli = 0 where id = ${lineId}`))).toMatch(/Only draft/);
    expect(
      await failure(
        rows(adminId, sql`
          insert into public.delivery_note_lines (delivery_note_id, order_item_id, position, product_name, sku, format_name, unit,
            decimals, requested_milli, delivered_milli, unit_price_cents, vat_rate_bp)
          select ${noteId}, order_item_id, 2, 'X', 'X', 'X', 'UNIT', 0, 1000, 1000, 1000, 1000
          from public.delivery_note_lines where id = ${lineId}`),
      ),
    ).toMatch(/Only draft/);
    expect(await count(adminId, sql`delete from public.delivery_notes where id = ${noteId} returning 1`)).toBe(0);
    expect(await failure(rows(adminId, sql`delete from public.delivery_note_lines where id = ${lineId}`))).toMatch(/permission denied/);
  });

  it("void issued notes with a reason, touching only the void columns, and freeze them afterwards", async () => {
    const { noteId } = await draft();
    await issue(noteId);
    expect(await failure(rows(adminId, sql`update public.delivery_notes set status = 'VOIDED' where id = ${noteId}`))).toMatch(/delivery_notes_voided_shape/);
    expect(
      await failure(
        rows(adminId, sql`
          update public.delivery_notes set status = 'VOIDED', voided_at = now(), voided_by_user_id = ${adminId}, voided_reason = 'x', valued = false
          where id = ${noteId}`),
      ),
    ).toMatch(/cannot be changed/);
    expect(
      await count(adminId, sql`
        update public.delivery_notes set status = 'VOIDED', voided_at = now(), voided_by_user_id = ${adminId}, voided_reason = 'Error'
        where id = ${noteId} returning 1`),
    ).toBe(1);
    expect(await failure(rows(adminId, sql`update public.delivery_notes set voided_reason = 'Otra' where id = ${noteId}`))).toMatch(/cannot be changed/);
    expect(await failure(rows(adminId, sql`update public.delivery_notes set status = 'ISSUED' where id = ${noteId}`))).toMatch(/cannot be changed/);
  });

  it("never go back to draft or skip issuing", async () => {
    const { noteId } = await draft();
    expect(await failure(rows(adminId, sql`update public.delivery_notes set status = 'ISSUED' where id = ${noteId}`))).toMatch(
      /delivery_notes_issued_shape/,
    );
    await issue(noteId);
    expect(
      await failure(rows(adminId, sql`update public.delivery_notes set status = 'DRAFT', number = null, valued = null, snapshot = null, issued_at = null where id = ${noteId}`)),
    ).toMatch(/cannot be changed/);
  });
});

describe("nominal weight checks", () => {
  it("are enforced on product formats and order lines", async () => {
    expect(
      await failure(privileged(sql`update public.product_formats set nominal_weight_milli = 500, unit = 'KILOGRAM', decimals = 2 where id = ${item.formatId}`)),
    ).toMatch(/product_formats_nominal_weight/);
    expect(await failure(privileged(sql`update public.product_formats set nominal_weight_milli = 0 where id = ${item.formatId}`))).toMatch(
      /product_formats_nominal_weight/,
    );
    expect(await count(adminId, sql`update public.product_formats set nominal_weight_milli = 500 where id = ${item.formatId} returning 1`)).toBe(1);
  });
});
