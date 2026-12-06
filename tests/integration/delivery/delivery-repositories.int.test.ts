import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { DrizzleCompanySettingsRepository } from "@/modules/company/infrastructure/drizzle-company-settings-repository";
import type { CompanySettings } from "@/modules/company";
import type { DeliveryNoteSnapshot } from "@/modules/delivery";
import { DrizzleDeliveryNoteRepository } from "@/modules/delivery/infrastructure/drizzle-delivery-note-repository";
import { DrizzleRouteRepository } from "@/modules/delivery/infrastructure/drizzle-route-repository";
import type { DatabaseHandle } from "@/shared/infrastructure/db/client";
import { Money } from "@/shared/kernel/money";
import { TestData } from "../support/fixtures";
import { createTestDatabase } from "../support/test-database";

let handle: DatabaseHandle;
let data: TestData;
let routes: DrizzleRouteRepository;
let notes: DrizzleDeliveryNoteRepository;
let company: DrizzleCompanySettingsRepository;
let admin: { userId: string };
let customer: { customerId: string; userId: string };
let other: { customerId: string; userId: string };
let item: { productId: string; formatId: string };
let original: CompanySettings;
// A year no other test uses: delivery note numbers keep increasing across runs.
const YEAR = 2096;

const snapshot: DeliveryNoteSnapshot = {
  supplier: {
    legalName: "Embutidos Test S.L.",
    commercialName: null,
    taxId: "B12345674",
    fiscalAddress: { line: "Polígono 1", postalCode: "28914", city: "Leganés", province: "Madrid" },
    phone: null,
    email: null,
    logoStorageKey: null,
    mercantileRegistry: null,
    sanitaryRegistryNumber: "10.000/M",
    legalText: null,
  },
  customer: { businessName: "Cliente test", taxId: "B12345674" },
  deliveryAddress: { addressLine: "Calle 1", city: "Madrid", postalCode: "28001", province: "Madrid", instructions: null },
  orderNumber: "PED-2099-000000001",
  orderPlacedAt: "2099-01-01T09:00:00.000Z",
  deliveryDate: "2099-01-05",
  routeName: "Norte",
};

async function orderItemId(orderId: string): Promise<string> {
  const found = (await handle.db.execute(sql`select id from public.order_items where order_id = ${orderId}`)) as unknown as { id: string }[];
  const id = found[0]?.id;
  if (!id) throw new Error("order item missing");
  return id;
}

async function draftFor(status = "PREPARING") {
  const orderId = await data.order(customer, item, { status });
  const created = await notes.createDraft(admin, {
    orderId,
    createdByUserId: admin.userId,
    lines: [
      {
        orderItemId: await orderItemId(orderId),
        position: 1,
        productName: "Chorizo",
        sku: "CHO-1",
        formatName: "Paquete ~500 g",
        unit: "PACKAGE",
        decimals: 0,
        nominalWeightMilli: 500,
        requestedMilli: 1000,
        deliveredMilli: 1000,
        actualWeightMilli: null,
        unitPrice: Money.fromCents(1000),
        vatRateBp: 1000,
      },
    ],
  });
  if (!created.ok) throw new Error(created.error.code);
  return { orderId, noteId: created.value.noteId };
}

beforeAll(async () => {
  handle = createTestDatabase(2);
  data = new TestData(handle.db);
  routes = new DrizzleRouteRepository(handle.db);
  notes = new DrizzleDeliveryNoteRepository(handle.db);
  company = new DrizzleCompanySettingsRepository(handle.db);
  const list = await data.priceList();
  customer = await data.activeCustomer(list);
  other = await data.activeCustomer(list);
  admin = { userId: await data.admin() };
  const productId = await data.product();
  item = { productId, formatId: await data.format(productId) };
  original = await company.get(admin);
});

afterAll(async () => {
  // The single company row is shared with other suites: restore it.
  const { logoStorageKey, ...rest } = original;
  await company.save(admin, rest);
  await company.setLogo(admin, logoStorageKey);
  await data.cleanup();
  await handle.close();
});

describe("DrizzleRouteRepository", () => {
  it("creates routes with case-insensitive unique names, assigns one route per customer and lists counts", async () => {
    const name = `Ruta ${randomUUID().slice(0, 8)}`;
    const created = await routes.create(admin, { name, description: "Lunes y jueves", isActive: true });
    if (!created.ok) throw new Error(created.error.code);
    data.trackRoute(created.value.routeId);
    expect(await routes.create(admin, { name: name.toUpperCase(), description: null, isActive: true })).toMatchObject({
      ok: false,
      error: { code: "ROUTE_NAME_EXISTS" },
    });
    const second = await routes.create(admin, { name: `${name} B`, description: null, isActive: false });
    if (!second.ok) throw new Error(second.error.code);
    data.trackRoute(second.value.routeId);
    expect(await routes.save(admin, second.value.routeId, { name, description: null, isActive: false })).toMatchObject({
      error: { code: "ROUTE_NAME_EXISTS" },
    });

    await routes.assignCustomer(admin, customer.customerId, created.value.routeId);
    await routes.assignCustomer(admin, other.customerId, second.value.routeId);
    await routes.assignCustomer(admin, other.customerId, created.value.routeId);
    expect(await routes.findById(admin, created.value.routeId)).toMatchObject({ name, description: "Lunes y jueves", isActive: true, customerCount: 2 });
    expect(new Set(await routes.customerIdsOfRoute(admin, created.value.routeId))).toEqual(new Set([customer.customerId, other.customerId]));
    expect(await routes.customerIdsOfRoute(admin, randomUUID())).toBeNull();
    expect(await routes.routeOfCustomer(admin, customer.customerId)).toEqual({ id: created.value.routeId, name });
    const listed = await routes.list(admin);
    const mine = listed.filter((route) => route.id === created.value.routeId || route.id === second.value.routeId);
    expect(mine.map((route) => [route.isActive, route.customerCount])).toEqual([
      [true, 2],
      [false, 0],
    ]);

    await routes.assignCustomer(admin, other.customerId, null);
    expect(await routes.routeOfCustomer(admin, other.customerId)).toBeNull();
    expect([...(await routes.routesOfCustomers(admin, [customer.customerId, other.customerId])).keys()]).toEqual([customer.customerId]);
  });
});

describe("DrizzleDeliveryNoteRepository", () => {
  it("creates one active draft per order, saves delivered data and discards drafts", async () => {
    const { orderId, noteId } = await draftFor();
    expect(await notes.createDraft(admin, { orderId, createdByUserId: admin.userId, lines: [] })).toMatchObject({
      error: { code: "DELIVERY_NOTE_EXISTS" },
    });
    const note = await notes.findById(admin, noteId);
    const line = note?.lines[0];
    if (!line) throw new Error("line missing");
    expect(line).toMatchObject({ requestedMilli: 1000, deliveredMilli: 1000, actualWeightMilli: null, nominalWeightMilli: 500 });
    expect(line.unitPrice.cents).toBe(1000n);

    expect((await notes.saveDraft(admin, noteId, { observations: "Sin incidencias", lines: [{ ...line, deliveredMilli: 2000, actualWeightMilli: 1040 }] })).ok).toBe(true);
    expect(await notes.findById(admin, noteId)).toMatchObject({
      observations: "Sin incidencias",
      lines: [{ requestedMilli: 1000, deliveredMilli: 2000, actualWeightMilli: 1040 }],
    });

    expect((await notes.deleteDraft(admin, noteId)).ok).toBe(true);
    expect(await notes.findById(admin, noteId)).toBeNull();
    expect((await notes.createDraft(admin, { orderId, createdByUserId: admin.userId, lines: [] })).ok).toBe(true);
  });

  it("issues with consecutive numbers and the snapshot, then voids; a new draft may follow", async () => {
    const first = await draftFor();
    const second = await draftFor("DELIVERED");
    const issuedAt = new Date("2096-03-01T10:00:00Z");
    const a = await notes.issue(admin, { noteId: first.noteId, year: YEAR, valued: true, issuedAt, issuedByUserId: admin.userId, snapshot });
    const b = await notes.issue(admin, { noteId: second.noteId, year: YEAR, valued: false, issuedAt, issuedByUserId: admin.userId, snapshot });
    if (!a.ok || !b.ok) throw new Error("issue failed");
    expect(a.value.number).toMatch(/^ALB-2096-\d{6,}$/);
    expect(Number(b.value.number.slice(9))).toBe(Number(a.value.number.slice(9)) + 1);
    expect(await notes.issue(admin, { noteId: first.noteId, year: YEAR, valued: true, issuedAt, issuedByUserId: admin.userId, snapshot })).toMatchObject({
      error: { code: "DELIVERY_NOTE_NOT_DRAFT" },
    });
    expect(await notes.findById(admin, first.noteId)).toMatchObject({ status: "ISSUED", valued: true, issuedAt, snapshot });
    expect((await notes.saveDraft(admin, first.noteId, { observations: null, lines: [] })).ok).toBe(false);
    expect((await notes.deleteDraft(admin, first.noteId)).ok).toBe(false);

    const voidedAt = new Date("2096-03-02T10:00:00Z");
    expect((await notes.void(admin, { noteId: first.noteId, reason: "Peso mal anotado", at: voidedAt, userId: admin.userId })).ok).toBe(true);
    expect(await notes.void(admin, { noteId: first.noteId, reason: "Otra", at: voidedAt, userId: admin.userId })).toMatchObject({
      error: { code: "DELIVERY_NOTE_NOT_ISSUED" },
    });
    expect((await notes.createDraft(admin, { orderId: first.orderId, createdByUserId: admin.userId, lines: [] })).ok).toBe(true);
    const listed = await notes.listForOrder(admin, first.orderId);
    expect(listed.map((note) => note.status)).toEqual(["DRAFT", "VOIDED"]);
    expect(listed[1]).toMatchObject({ number: a.value.number, voidedAt, voidedReason: "Peso mal anotado" });
  });
});

describe("DrizzleCompanySettingsRepository", () => {
  it("reads the seeded row and saves data and logo separately", async () => {
    const data: Omit<CompanySettings, "logoStorageKey"> = {
      legalName: "Embutidos Test S.L.",
      commercialName: "Test",
      taxId: "B12345674",
      fiscalAddress: { line: "Polígono 1", postalCode: "28914", city: "Leganés", province: "Madrid" },
      phone: "+34 910 000 000",
      email: "pedidos@test.local",
      mercantileRegistry: null,
      sanitaryRegistryNumber: "10.000/M",
      deliveryNoteLegalText: "Conservar en frío.",
      priceDisplayMode: "VAT_INCLUSIVE",
      defaultDeliveryNoteValued: true,
    };
    await company.save(admin, data);
    const key = `company/logo-${randomUUID()}`;
    await company.setLogo(admin, key);
    expect(await company.get(admin)).toEqual({ ...data, logoStorageKey: key });
    expect(await company.get(customer)).toMatchObject({ priceDisplayMode: "VAT_INCLUSIVE" });
  });
});
