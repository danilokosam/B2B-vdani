import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { DrizzleCatalogRepository } from "@/modules/catalog/infrastructure/drizzle-catalog-repository";
import type { DatabaseHandle } from "@/shared/infrastructure/db/client";
import { TestData } from "../support/fixtures";
import { createTestDatabase } from "../support/test-database";

let handle: DatabaseHandle;
let data: TestData;
let repo: DrizzleCatalogRepository;
let admin: { userId: string };
let customer: { userId: string };
const tag = randomUUID().slice(0, 8).toUpperCase();

const productData = (sku: string, name = `Chorizo ${tag}`) => ({ sku, name, description: "Ahumado", vatRateBp: 1000, isAvailable: true });
const formatData = { name: "Kilo", unit: "KILOGRAM" as const, decimals: 2, minimumMilli: 500, stepMilli: 250, isAvailable: true, sortOrder: 1, nominalWeightMilli: null };

async function createProduct(sku: string, name?: string) {
  const created = await repo.createProduct(admin, productData(sku, name));
  if (!created.ok) throw new Error(created.error.code);
  data.trackProduct(created.value.productId);
  return created.value.productId;
}

beforeAll(async () => {
  handle = createTestDatabase(2);
  data = new TestData(handle.db);
  repo = new DrizzleCatalogRepository(handle.db);
  admin = { userId: await data.admin() };
  customer = { userId: (await data.activeCustomer(await data.priceList())).userId };
});

afterAll(async () => {
  await data.cleanup();
  await handle.close();
});

describe("DrizzleCatalogRepository", () => {
  it("creates and reads a product with formats and images", async () => {
    const productId = await createProduct(`A-${tag}`);
    const { formatId } = await repo.createFormat(admin, productId, formatData);
    const { imageId } = await repo.addImage(admin, { productId, storageKey: `test/${randomUUID()}`, contentType: "image/webp", altText: "Foto" });

    const detail = await repo.findProduct(admin, productId);
    expect(detail?.product).toMatchObject({ sku: `A-${tag}`, vatRateBp: 1000, description: "Ahumado", archivedAt: null });
    expect(detail?.formats).toEqual([{ ...formatData, id: formatId, productId, archivedAt: null }]);
    expect(detail?.images).toMatchObject([{ id: imageId, contentType: "image/webp", altText: "Foto", sortOrder: 0 }]);
  });

  it("reports a duplicate SKU on create and on save", async () => {
    await createProduct(`B-${tag}`);
    const duplicate = await repo.createProduct(admin, productData(`B-${tag}`));
    expect(!duplicate.ok && duplicate.error.code).toBe("SKU_ALREADY_EXISTS");

    const other = await createProduct(`C-${tag}`);
    const detail = await repo.findProduct(admin, other);
    if (!detail) throw new Error("missing");
    const saved = await repo.saveProduct(admin, { ...detail.product, sku: `B-${tag}` });
    expect(!saved.ok && saved.error.code).toBe("SKU_ALREADY_EXISTS");
  });

  it("saves products and formats", async () => {
    const productId = await createProduct(`D-${tag}`);
    const { formatId } = await repo.createFormat(admin, productId, formatData);
    const detail = await repo.findProduct(admin, productId);
    if (!detail?.formats[0]) throw new Error("missing");
    const archivedAt = new Date("2026-12-06T10:00:00Z");
    expect((await repo.saveProduct(admin, { ...detail.product, name: "Renombrado", isAvailable: false })).ok).toBe(true);
    await repo.saveFormat(admin, { ...detail.formats[0], name: "Medio kilo", archivedAt });
    const reloaded = await repo.findProduct(admin, productId);
    expect(reloaded?.product).toMatchObject({ name: "Renombrado", isAvailable: false });
    expect(reloaded?.formats.find((f) => f.id === formatId)).toMatchObject({ name: "Medio kilo", archivedAt });
  });

  it("lists products with search, archive filter, format counts and pagination", async () => {
    const searchable = await createProduct(`E-${tag}`, `Morcilla ${tag}`);
    await repo.createFormat(admin, searchable, formatData);
    await repo.createFormat(admin, searchable, { ...formatData, name: "Paquete", unit: "PACKAGE", decimals: 0, minimumMilli: 1000, stepMilli: 1000 });

    const page = await repo.listProducts(admin, { search: `morcilla ${tag.toLowerCase()}`, archive: "active", page: 1, pageSize: 10 });
    expect(page.total).toBe(1);
    expect(page.items[0]).toMatchObject({ id: searchable, formatCount: 2 });
    expect((await repo.listProducts(admin, { search: `E-${tag}`, archive: "archived", page: 1, pageSize: 10 })).total).toBe(0);
    expect((await repo.listProducts(admin, { search: "100%_literal", archive: "active", page: 1, pageSize: 10 })).total).toBe(0);
  });

  it("finds and removes images", async () => {
    const productId = await createProduct(`F-${tag}`);
    const { imageId } = await repo.addImage(admin, { productId, storageKey: `test/${randomUUID()}`, contentType: "image/png", altText: null });
    expect((await repo.findImage(admin, imageId))?.productId).toBe(productId);
    await repo.removeImage(admin, imageId);
    expect(await repo.findImage(admin, imageId)).toBeNull();
  });

  it("lists the customer catalog without archived products or formats", async () => {
    const visible = await createProduct(`G-${tag}`, `Arepa ${tag}`);
    const { formatId } = await repo.createFormat(admin, visible, formatData);
    const { formatId: archivedFormat } = await repo.createFormat(admin, visible, { ...formatData, name: "Viejo" });
    const detail = await repo.findProduct(admin, visible);
    const old = detail?.formats.find((f) => f.id === archivedFormat);
    if (!old) throw new Error("missing");
    await repo.saveFormat(admin, { ...old, archivedAt: new Date() });
    const hidden = await createProduct(`H-${tag}`, `Arepa ${tag} vieja`);
    const hiddenDetail = await repo.findProduct(admin, hidden);
    if (!hiddenDetail) throw new Error("missing");
    await repo.saveProduct(admin, { ...hiddenDetail.product, archivedAt: new Date() });

    const rows = await repo.listCatalog(customer, { search: `arepa ${tag.toLowerCase()}` });
    expect(rows.map((r) => r.product.id)).toEqual([visible]);
    expect(rows[0]?.formats.map((f) => f.id)).toEqual([formatId]);
    expect((await repo.listCatalog(customer, { productId: visible })).map((r) => r.product.id)).toEqual([visible]);
  });

  it("lists priceable formats (non-archived) with product data", async () => {
    const productId = await createProduct(`I-${tag}`, `Chicharrón ${tag}`);
    const { formatId } = await repo.createFormat(admin, productId, formatData);
    const formats = await repo.listPriceableFormats(admin);
    expect(formats.find((f) => f.formatId === formatId)).toEqual({
      formatId,
      productId,
      productName: `Chicharrón ${tag}`,
      sku: `I-${tag}`,
      formatName: "Kilo",
      unit: "KILOGRAM",
      isAvailable: true,
    });
  });

  it("finds orderable formats by id for ordering: rule, VAT and availability; archived ones are absent for customers", async () => {
    const productId = await createProduct(`J-${tag}`, `Morcilla ${tag}`);
    const { formatId } = await repo.createFormat(admin, productId, formatData);
    const { formatId: archived } = await repo.createFormat(admin, productId, { ...formatData, name: "Archivado" });
    const { formatId: unavailable } = await repo.createFormat(admin, productId, { ...formatData, name: "Agotado", isAvailable: false });
    const detail = await repo.findProduct(admin, productId);
    const old = detail?.formats.find((f) => f.id === archived);
    if (!old) throw new Error("missing");
    await repo.saveFormat(admin, { ...old, archivedAt: new Date() });

    const found = await repo.findOrderableFormats(customer, [formatId, archived, unavailable, randomUUID()]);
    expect([...found.keys()].sort()).toEqual([formatId, unavailable].sort());
    expect(found.get(formatId)).toEqual({
      formatId,
      productId,
      productName: `Morcilla ${tag}`,
      sku: `J-${tag}`,
      formatName: "Kilo",
      unit: "KILOGRAM",
      decimals: 2,
      minimumMilli: 500,
      stepMilli: 250,
      nominalWeightMilli: null,
      vatRateBp: 1000,
      orderable: true,
    });
    expect(found.get(unavailable)?.orderable).toBe(false);
    expect((await repo.findOrderableFormats(customer, [])).size).toBe(0);
  });

  it("stores the nominal weight of a format and gives it to ordering (ADR-0019)", async () => {
    const productId = await createProduct(`N-${tag}`, `Chorizo ${tag}`);
    const pack = { ...formatData, name: "Paquete ~500 g", unit: "PACKAGE" as const, decimals: 0, minimumMilli: 1000, stepMilli: 1000, nominalWeightMilli: 500 };
    const { formatId } = await repo.createFormat(admin, productId, pack);
    const stored = (await repo.findProduct(admin, productId))?.formats.find((f) => f.id === formatId);
    expect(stored?.nominalWeightMilli).toBe(500);
    if (!stored) throw new Error("missing");
    await repo.saveFormat(admin, { ...stored, nominalWeightMilli: 750 });
    expect((await repo.findOrderableFormats(customer, [formatId])).get(formatId)?.nominalWeightMilli).toBe(750);
  });
});
