import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { DrizzleCustomerRepository } from "@/modules/customers/infrastructure/drizzle-customer-repository";
import { DrizzlePriceListRepository } from "@/modules/pricing/infrastructure/drizzle-price-list-repository";
import type { DatabaseHandle } from "@/shared/infrastructure/db/client";
import { TestData } from "../support/fixtures";
import { createTestDatabase } from "../support/test-database";

let handle: DatabaseHandle;
let data: TestData;
let repo: DrizzleCustomerRepository;
let adminId: string;
let priceListId: string;

beforeAll(async () => {
  handle = createTestDatabase(2);
  data = new TestData(handle.db);
  repo = new DrizzleCustomerRepository(handle.db);
  adminId = await data.admin();
  priceListId = await data.defaultPriceListId();
});

afterAll(async () => {
  await data.cleanup();
  await handle.close();
});

describe("DrizzleCustomerRepository", () => {
  it("stores a registration as a pending customer with its delivery address and user link", async () => {
    const { customerId, userId, taxId } = await data.customer({ businessName: "Panadería Integración" });
    const customer = await repo.findById({ userId: adminId }, customerId);
    expect(customer).toMatchObject({
      id: customerId,
      businessName: "Panadería Integración",
      taxId,
      status: "PENDING_APPROVAL",
      priceListId: null,
      billingAddress: { line: "Calle Mayor 1", city: "Madrid", postalCode: "28001", province: "Madrid" },
      deliveryAddress: { line: "Calle Mayor 1", city: "Madrid", postalCode: "28001", province: "Madrid", instructions: null },
    });
    expect(await repo.findLinkForUser({ userId })).toEqual({
      id: customerId,
      status: "PENDING_APPROVAL",
      businessName: "Panadería Integración",
    });
    expect(await repo.existsWithTaxId(taxId)).toBe(true);
  });

  it("lists customers for admins with status filter and search", async () => {
    const { customerId } = await data.customer({ businessName: "Charcutería Búsqueda Única" });
    const page = await repo.list({ userId: adminId }, { status: "PENDING_APPROVAL", search: "búsqueda única", pageSize: 10 });
    expect(page.items.map((c) => c.id)).toEqual([customerId]);
    expect(page.total).toBe(1);
  });

  it("lists the ids of active customers only", async () => {
    const pending = await data.customer({ businessName: "Pendiente Activos" });
    const active = await data.activeCustomer(priceListId);
    const ids = await repo.activeIds({ userId: adminId });
    expect(ids).toContain(active.customerId);
    expect(ids).not.toContain(pending.customerId);
  });

  it("persists status changes only when the expected status still matches", async () => {
    const { customerId } = await data.customer();
    const actor = { userId: adminId };
    const current = (await repo.findById(actor, customerId))!;
    const approved = { ...current, status: "ACTIVE" as const, priceListId, approvedAt: new Date(), approvedByUserId: adminId };

    expect(await repo.saveStatusChange(actor, approved, "PENDING_APPROVAL")).toBe(true);
    expect((await repo.findById(actor, customerId))?.status).toBe("ACTIVE");
    // A second admin acting on the stale PENDING state must not overwrite it.
    expect(await repo.saveStatusChange(actor, { ...approved, status: "REJECTED", rejectionReason: "x" }, "PENDING_APPROVAL")).toBe(false);
    expect((await repo.findById(actor, customerId))?.status).toBe("ACTIVE");
  });

  it("saves admin edits and reports duplicate tax ids as a conflict", async () => {
    const a = await data.customer();
    const b = await data.customer();
    const actor = { userId: adminId };
    const customerA = (await repo.findById(actor, a.customerId))!;

    const edited = await repo.saveDetails(actor, {
      ...customerA,
      businessName: "Editado S.L.",
      notes: "Nota interna",
      priceListId,
      deliveryAddress: { ...customerA.deliveryAddress, city: "Alcorcón", instructions: "Puerta trasera" },
    });
    expect(edited.ok).toBe(true);
    expect(await repo.findById(actor, a.customerId)).toMatchObject({
      businessName: "Editado S.L.",
      notes: "Nota interna",
      priceListId,
      deliveryAddress: { city: "Alcorcón", instructions: "Puerta trasera" },
    });

    const duplicate = await repo.saveDetails(actor, { ...customerA, taxId: b.taxId });
    expect(!duplicate.ok && duplicate.error.code).toBe("TAX_ID_ALREADY_REGISTERED");
  });

  it("lets a customer update its own contact data and delivery address", async () => {
    const { customerId, userId } = await data.customer();
    await repo.saveProfile({ userId }, customerId, {
      contactName: "Nuevo Contacto",
      phone: "+34 699 999 999",
      deliveryAddress: { line: "Avenida 2", city: "Móstoles", postalCode: "28931", province: "Madrid", instructions: null },
    });
    expect(await repo.findById({ userId }, customerId)).toMatchObject({
      contactName: "Nuevo Contacto",
      phone: "+34 699 999 999",
      deliveryAddress: { line: "Avenida 2", city: "Móstoles" },
    });
  });
});

describe("DrizzlePriceListRepository", () => {
  it("shows all price lists to admins and only the assigned one to customers", async () => {
    const lists = new DrizzlePriceListRepository(handle.db);
    const { customerId, userId } = await data.customer();

    expect((await lists.list({ userId: adminId })).some((l) => l.id === priceListId)).toBe(true);
    expect(await lists.exists({ userId: adminId }, priceListId)).toBe(true);
    // Not assigned yet: invisible to the customer.
    expect(await lists.exists({ userId }, priceListId)).toBe(false);

    const actor = { userId: adminId };
    const current = (await repo.findById(actor, customerId))!;
    await repo.saveStatusChange(actor, { ...current, status: "ACTIVE", priceListId }, "PENDING_APPROVAL");
    expect(await lists.exists({ userId }, priceListId)).toBe(true);
  });
});
