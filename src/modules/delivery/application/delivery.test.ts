import { beforeEach, describe, expect, it } from "vitest";
import type { Session } from "@/modules/identity";
import type { Clock } from "@/shared/kernel/clock";
import { LocalDate } from "@/shared/kernel/local-date";
import { Money } from "@/shared/kernel/money";
import type { DeliveryOrder } from "./ports";
import {
  makeCreateDeliveryNoteDraft,
  makeDiscardDeliveryNoteDraft,
  makeGetDeliveryNote,
  makeGetOrderDeliveryNotes,
  makeIssueDeliveryNote,
  makeRenderDeliveryNotePdf,
  makeSaveDeliveryNoteDraft,
  makeVoidDeliveryNote,
} from "./delivery-notes";
import { makeAssignCustomerRoute, makeCreateRoute, makeGetCustomerRoute, makeGetRouteSheet, makeListRoutes, makeUpdateRoute } from "./routes";
import {
  FakeCompanyDocuments,
  FakeDeliveryNoteRepository,
  FakeDeliveryOrders,
  FakeFileStorage,
  FakeRenderer,
  FakeRouteRepository,
  fakeUuid,
} from "./testing/fakes";

// 31 Dec 2026, 23:30 UTC is already 1 Jan 2027 in Madrid: the number takes the business year.
const NOW = new Date("2026-12-31T23:30:00Z");
const clock: Clock = { now: () => NOW };
const timeZone = "Europe/Madrid";
const admin: Session = { userId: fakeUuid("0ad0", 1), email: "a@x.es", fullName: "A", role: "ADMIN", customer: null };
const customerSession: Session = {
  userId: fakeUuid("0b00", 1),
  email: "c@x.es",
  fullName: "C",
  role: "CUSTOMER",
  customer: { id: fakeUuid("0c00", 1), status: "ACTIVE", businessName: "Asadero" },
};
const CUSTOMER = fakeUuid("0c00", 1);
const ORDER = fakeUuid("0e00", 1);

let orders: FakeDeliveryOrders;
let company: FakeCompanyDocuments;
let routes: FakeRouteRepository;
let notes: FakeDeliveryNoteRepository;
let renderer: FakeRenderer;
let storage: FakeFileStorage;

function order(over: Partial<DeliveryOrder> = {}): DeliveryOrder {
  return {
    id: ORDER,
    orderNumber: "PED-2026-000007",
    status: "PREPARING",
    customerId: CUSTOMER,
    customerBusinessName: "Asadero El Fogón",
    customerTaxId: "B76543210",
    deliveryAddress: { addressLine: "Calle Mayor 1", city: "Madrid", postalCode: "28001", province: "Madrid", instructions: "Puerta trasera" },
    placedAt: new Date("2026-12-28T09:00:00Z"),
    requestedDeliveryDate: LocalDate.fromParts(2026, 12, 30),
    items: [
      { id: fakeUuid("0f00", 1), productName: "Chorizo", sku: "CHO-1", formatName: "Paquete ~500 g", unit: "PACKAGE", decimals: 0, nominalWeightMilli: 500, quantityMilli: 10_000, unitPrice: Money.fromCents(400), vatRateBp: 1000 },
      { id: fakeUuid("0f00", 2), productName: "Morcilla", sku: "MOR-1", formatName: "Kilo", unit: "KILOGRAM", decimals: 2, nominalWeightMilli: null, quantityMilli: 5000, unitPrice: Money.fromCents(1250), vatRateBp: 1000 },
    ],
    ...over,
  };
}

const noteDeps = () => ({ orders, company, routes, notes, renderer, storage, clock, timeZone });
const code = (result: { ok: boolean; error?: { code: string } }) => (result.ok ? null : (result.error?.code ?? null));
const details = (result: { ok: boolean; error?: { details?: unknown } }) => (result.ok ? null : result.error?.details);

beforeEach(() => {
  orders = new FakeDeliveryOrders();
  company = new FakeCompanyDocuments();
  routes = new FakeRouteRepository();
  notes = new FakeDeliveryNoteRepository();
  renderer = new FakeRenderer();
  storage = new FakeFileStorage();
  orders.orders.set(ORDER, order());
});

async function createDraft() {
  const created = await makeCreateDeliveryNoteDraft(noteDeps())(admin, ORDER);
  if (!created.ok) throw new Error(created.error.code);
  return created.value.noteId;
}

const lineIds = (noteId: string) => notes.notes.get(noteId)?.lines.map((line) => line.id) ?? [];

describe("routes", () => {
  it("are created, renamed and deactivated by admins, with unique names", async () => {
    const create = makeCreateRoute({ routes });
    expect(code(await create(customerSession, { name: "Norte" }))).toBe("ADMIN_ROLE_REQUIRED");
    const created = await create(admin, { name: " Norte ", description: "", isActive: "on" });
    if (!created.ok) throw new Error(created.error.code);
    expect(code(await create(admin, { name: "norte", isActive: "on" }))).toBe("ROUTE_NAME_EXISTS");
    expect(details(await create(admin, { name: "" }))).toEqual({ name: "required" });

    expect((await makeUpdateRoute({ routes })(admin, created.value.routeId, { name: "Norte y Centro", description: "Lunes" })).ok).toBe(true);
    const listed = await makeListRoutes({ routes })(admin);
    expect(listed.ok && listed.value).toMatchObject([{ name: "Norte y Centro", description: "Lunes", isActive: false }]);
    expect(code(await makeUpdateRoute({ routes })(admin, fakeUuid("0d00", 9), { name: "X" }))).toBe("ROUTE_NOT_FOUND");
  });

  it("are assigned to customers (one each); inactive routes cannot be assigned", async () => {
    const active = await makeCreateRoute({ routes })(admin, { name: "Norte", isActive: "on" });
    const inactive = await makeCreateRoute({ routes })(admin, { name: "Sur" });
    if (!active.ok || !inactive.ok) throw new Error("setup");
    const assign = makeAssignCustomerRoute({ routes });
    expect((await assign(admin, CUSTOMER, { routeId: active.value.routeId })).ok).toBe(true);
    expect(await makeGetCustomerRoute({ routes })(admin, CUSTOMER)).toEqual({ ok: true, value: { id: active.value.routeId, name: "Norte" } });
    expect(code(await assign(admin, CUSTOMER, { routeId: inactive.value.routeId }))).toBe("ROUTE_INACTIVE");
    expect(code(await assign(admin, CUSTOMER, { routeId: fakeUuid("0d00", 9) }))).toBe("ROUTE_NOT_FOUND");
    expect((await assign(admin, CUSTOMER, { routeId: "" })).ok).toBe(true);
    expect(await makeGetCustomerRoute({ routes })(admin, CUSTOMER)).toEqual({ ok: true, value: null });
    expect(code(await assign(customerSession, CUSTOMER, { routeId: "" }))).toBe("ADMIN_ROLE_REQUIRED");
  });

  it("group the day's orders on the route sheet, customers without a route last", async () => {
    const north = await makeCreateRoute({ routes })(admin, { name: "Norte", isActive: "on" });
    if (!north.ok) throw new Error("setup");
    await makeAssignCustomerRoute({ routes })(admin, CUSTOMER, { routeId: north.value.routeId });
    orders.orders.set(fakeUuid("0e00", 2), order({ id: fakeUuid("0e00", 2), orderNumber: "PED-2026-000008", customerId: fakeUuid("0c00", 2), customerBusinessName: "Bar Sol" }));
    orders.orders.set(fakeUuid("0e00", 3), order({ id: fakeUuid("0e00", 3), orderNumber: "PED-2026-000009", status: "CANCELLED" }));
    const sheet = await makeGetRouteSheet({ orders, routes, clock, timeZone })(admin, { date: "2026-12-30" });
    if (!sheet.ok) throw new Error(sheet.error.code);
    expect(sheet.value.groups.map((group) => [group.route?.name ?? null, group.orders.map((o) => o.orderNumber)])).toEqual([
      ["Norte", ["PED-2026-000007"]],
      [null, ["PED-2026-000008"]],
    ]);
    const today = await makeGetRouteSheet({ orders, routes, clock, timeZone })(admin, {});
    expect(today.ok && today.value.date.toString()).toBe("2027-01-01");
    expect(details(await makeGetRouteSheet({ orders, routes, clock, timeZone })(admin, { date: "x" }))).toEqual({ date: "invalid_date" });
  });
});

describe("delivery note drafts", () => {
  it("are created from an order being prepared, copying its lines", async () => {
    const noteId = await createDraft();
    const note = await makeGetDeliveryNote(noteDeps())(admin, noteId);
    expect(note.ok && note.value.note.lines.map((l) => [l.productName, l.requestedMilli, l.deliveredMilli, l.actualWeightMilli, l.unitPrice.cents])).toEqual([
      ["Chorizo", 10_000, 10_000, null, 400n],
      ["Morcilla", 5000, 5000, null, 1250n],
    ]);
    expect(note.ok && note.value.orderNumber).toBe("PED-2026-000007");
    expect(code(await makeCreateDeliveryNoteDraft(noteDeps())(admin, ORDER))).toBe("DELIVERY_NOTE_EXISTS");
  });

  it("need an order in preparation or later", async () => {
    orders.orders.set(ORDER, order({ status: "CONFIRMED" }));
    expect(code(await makeCreateDeliveryNoteDraft(noteDeps())(admin, ORDER))).toBe("ORDER_NOT_READY_FOR_DELIVERY_NOTE");
    expect(code(await makeCreateDeliveryNoteDraft(noteDeps())(admin, fakeUuid("0e00", 9)))).toBe("ORDER_NOT_FOUND");
    expect(code(await makeCreateDeliveryNoteDraft(noteDeps())(customerSession, ORDER))).toBe("ADMIN_ROLE_REQUIRED");
  });

  it("record delivered quantities, actual weights and observations; the order is not touched", async () => {
    const noteId = await createDraft();
    const [pack, kilo] = lineIds(noteId);
    const saved = await makeSaveDeliveryNoteDraft(noteDeps())(admin, noteId, {
      observations: "Faltó un paquete",
      [`delivered.${pack}`]: "9",
      [`actualWeight.${pack}`]: "4,68",
      [`delivered.${kilo}`]: "5,15",
      [`actualWeight.${kilo}`]: "",
    });
    expect(saved.ok).toBe(true);
    expect(notes.notes.get(noteId)?.lines.map((l) => [l.requestedMilli, l.deliveredMilli, l.actualWeightMilli])).toEqual([
      [10_000, 9000, 4680],
      [5000, 5150, null],
    ]);
    expect(notes.notes.get(noteId)?.observations).toBe("Faltó un paquete");
    expect(orders.orders.get(ORDER)?.items.map((item) => item.quantityMilli)).toEqual([10_000, 5000]);
  });

  it("report every invalid line on its own field and save nothing", async () => {
    const noteId = await createDraft();
    const [pack, kilo] = lineIds(noteId);
    const saved = await makeSaveDeliveryNoteDraft(noteDeps())(admin, noteId, {
      [`delivered.${pack}`]: "9,5",
      [`delivered.${kilo}`]: "5",
      [`actualWeight.${kilo}`]: "5",
    });
    expect(details(saved)).toEqual({ [`delivered.${pack}`]: "quantity_precision_exceeded", [`actualWeight.${kilo}`]: "actual_weight_not_allowed" });
    expect(notes.notes.get(noteId)?.lines.map((l) => l.deliveredMilli)).toEqual([10_000, 5000]);
    expect(details(await makeSaveDeliveryNoteDraft(noteDeps())(admin, noteId, { observations: "x".repeat(1001) }))).toMatchObject({ observations: "too_long" });
  });

  it("can be discarded, which allows a new draft", async () => {
    const noteId = await createDraft();
    expect((await makeDiscardDeliveryNoteDraft(noteDeps())(admin, noteId)).ok).toBe(true);
    expect((await makeCreateDeliveryNoteDraft(noteDeps())(admin, ORDER)).ok).toBe(true);
  });
});

describe("issuing delivery notes", () => {
  it("numbers the note in the business year and freezes company, customer, address, order and route", async () => {
    const north = await makeCreateRoute({ routes })(admin, { name: "Norte", isActive: "on" });
    if (!north.ok) throw new Error("setup");
    await makeAssignCustomerRoute({ routes })(admin, CUSTOMER, { routeId: north.value.routeId });
    const noteId = await createDraft();
    const issued = await makeIssueDeliveryNote(noteDeps())(admin, noteId, { valued: "VALUED" });
    expect(issued.ok && issued.value.number).toBe("ALB-2027-000001");
    const note = notes.notes.get(noteId);
    expect(note).toMatchObject({ status: "ISSUED", valued: true, issuedAt: NOW });
    expect(note?.snapshot).toMatchObject({
      supplier: { legalName: "Embutidos Antioquia S.L.", taxId: "B12345674", logoStorageKey: "company/logo-1" },
      customer: { businessName: "Asadero El Fogón", taxId: "B76543210" },
      deliveryAddress: { addressLine: "Calle Mayor 1", instructions: "Puerta trasera" },
      orderNumber: "PED-2026-000007",
      deliveryDate: "2026-12-30",
      routeName: "Norte",
    });
  });

  it("uses the admin's valued choice", async () => {
    company.defaultValued = true;
    const noteId = await createDraft();
    await makeIssueDeliveryNote(noteDeps())(admin, noteId, { valued: "NOT_VALUED" });
    expect(notes.notes.get(noteId)?.valued).toBe(false);
  });

  it("is refused while company data is incomplete, or when the order left preparation", async () => {
    const noteId = await createDraft();
    company.makeIncomplete();
    const refused = await makeIssueDeliveryNote(noteDeps())(admin, noteId, { valued: "VALUED" });
    expect([code(refused), details(refused)]).toEqual(["COMPANY_DATA_INCOMPLETE", { missing: "taxId" }]);
    company = new FakeCompanyDocuments();
    orders.orders.set(ORDER, order({ status: "CANCELLED" }));
    expect(code(await makeIssueDeliveryNote(noteDeps())(admin, noteId, { valued: "VALUED" }))).toBe("ORDER_NOT_READY_FOR_DELIVERY_NOTE");
    expect(details(await makeIssueDeliveryNote(noteDeps())(admin, noteId, { valued: "MAYBE" }))).toEqual({ valued: "invalid_option" });
  });

  it("freezes the note: no more edits, discards or second issues", async () => {
    const noteId = await createDraft();
    await makeIssueDeliveryNote(noteDeps())(admin, noteId, { valued: "VALUED" });
    expect(code(await makeSaveDeliveryNoteDraft(noteDeps())(admin, noteId, {}))).toBe("DELIVERY_NOTE_NOT_DRAFT");
    expect(code(await makeDiscardDeliveryNoteDraft(noteDeps())(admin, noteId))).toBe("DELIVERY_NOTE_NOT_DRAFT");
    expect(code(await makeIssueDeliveryNote(noteDeps())(admin, noteId, { valued: "VALUED" }))).toBe("DELIVERY_NOTE_NOT_DRAFT");
  });
});

describe("voiding and reissuing", () => {
  it("voids an issued note with a reason and then allows a new draft", async () => {
    const noteId = await createDraft();
    await makeIssueDeliveryNote(noteDeps())(admin, noteId, { valued: "VALUED" });
    expect(code(await makeVoidDeliveryNote(noteDeps())(admin, noteId, { reason: " " }))).toBe("VOID_REASON_REQUIRED");
    expect((await makeVoidDeliveryNote(noteDeps())(admin, noteId, { reason: "Peso mal anotado" })).ok).toBe(true);
    expect(notes.notes.get(noteId)).toMatchObject({ status: "VOIDED", voidedReason: "Peso mal anotado", number: "ALB-2027-000001" });
    expect(code(await makeVoidDeliveryNote(noteDeps())(admin, noteId, { reason: "Otra vez" }))).toBe("DELIVERY_NOTE_NOT_ISSUED");

    const second = await createDraft();
    await makeIssueDeliveryNote(noteDeps())(admin, second, { valued: "NOT_VALUED" });
    expect(notes.notes.get(second)?.number).toBe("ALB-2027-000002");
    const listed = await makeGetOrderDeliveryNotes(noteDeps())(admin, ORDER);
    expect(listed.ok && listed.value.notes.map((n) => [n.number, n.status])).toEqual([
      ["ALB-2027-000002", "ISSUED"],
      ["ALB-2027-000001", "VOIDED"],
    ]);
    expect(listed.ok && listed.value.canCreate).toBe(false);
  });
});

describe("order delivery-note summary", () => {
  it("says whether a draft can be created and what the company defaults are", async () => {
    company.defaultValued = true;
    const summary = await makeGetOrderDeliveryNotes(noteDeps())(admin, ORDER);
    expect(summary.ok && summary.value).toMatchObject({ canCreate: true, defaultValued: true, companyComplete: true, notes: [] });
    orders.orders.set(ORDER, order({ status: "PENDING" }));
    company.makeIncomplete();
    const pending = await makeGetOrderDeliveryNotes(noteDeps())(admin, ORDER);
    expect(pending.ok && pending.value).toMatchObject({ canCreate: false, companyComplete: false });
  });
});

describe("delivery note PDF", () => {
  it("is rendered only from issued (or voided) notes, with the snapshot logo", async () => {
    storage.objects.set("company/logo-1", { bytes: Uint8Array.from([1]), contentType: "image/png" });
    const noteId = await createDraft();
    expect(code(await makeRenderDeliveryNotePdf(noteDeps())(admin, noteId))).toBe("DELIVERY_NOTE_NOT_ISSUED");
    await makeIssueDeliveryNote(noteDeps())(admin, noteId, { valued: "VALUED" });
    const pdf = await makeRenderDeliveryNotePdf(noteDeps())(admin, noteId);
    expect(pdf.ok && pdf.value).toMatchObject({ fileName: "ALB-2027-000001.pdf" });
    expect(renderer.rendered[0]).toMatchObject({ number: "ALB-2027-000001", valued: true, voided: null, logo: { contentType: "image/png" } });

    await makeVoidDeliveryNote(noteDeps())(admin, noteId, { reason: "Error" });
    await makeRenderDeliveryNotePdf(noteDeps())(admin, noteId);
    expect(renderer.rendered[1]?.voided).toEqual({ at: NOW, reason: "Error" });
    expect(code(await makeRenderDeliveryNotePdf(noteDeps())(customerSession, noteId))).toBe("ADMIN_ROLE_REQUIRED");
    expect(code(await makeRenderDeliveryNotePdf(noteDeps())(admin, "nope"))).toBe("DELIVERY_NOTE_NOT_FOUND");
  });
});
