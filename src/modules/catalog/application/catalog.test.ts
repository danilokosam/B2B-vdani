import { beforeEach, describe, expect, it } from "vitest";
import type { Session } from "@/modules/identity";
import type { Clock } from "@/shared/kernel/clock";
import { Money } from "@/shared/kernel/money";
import { makeBrowseCatalog, makeGetCatalogProduct } from "./customer-catalog";
import {
  makeArchiveFormat,
  makeCreateFormat,
  makeRestoreFormat,
  makeUpdateFormat,
} from "./manage-formats";
import {
  makeArchiveProduct,
  makeCreateProduct,
  makeGetProduct,
  makeListProducts,
  makeRestoreProduct,
  makeUpdateProduct,
} from "./manage-products";
import { makeDeleteProductImage, makeGetProductImage, makeUploadProductImage } from "./product-images";
import { FakeCatalogRepository, FakeCustomerPriceSource, FakeFileStorage } from "./testing/fakes";

const NOW = new Date("2026-12-06T10:00:00Z");
const clock: Clock = { now: () => NOW };
const PNG = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4]);

const admin: Session = { userId: "00000000-0000-4000-8000-0000000000ad", email: "a@x.es", fullName: "Admin", role: "ADMIN", customer: null };
const customer = (status: "ACTIVE" | "PENDING_APPROVAL"): Session => ({
  userId: "00000000-0000-4000-8000-0000000000c0",
  email: "c@x.es",
  fullName: "Cliente",
  role: "CUSTOMER",
  customer: { id: "00000000-0000-4000-8000-0000000000c1", status, businessName: "El Fogón" },
});

const productInput = { sku: " cho-001 ", name: "Chorizo antioqueño", description: "", vatRateBp: "1000", isAvailable: "on" };
const formatInput = { name: "Paquete 5 uds", unit: "PACKAGE", decimals: "0", minimum: "1", step: "1", isAvailable: "on", sortOrder: "" };

let catalog: FakeCatalogRepository;
let storage: FakeFileStorage;
let prices: FakeCustomerPriceSource;
let ids: number;
const newId = () => `key-${++ids}`;

beforeEach(() => {
  catalog = new FakeCatalogRepository();
  storage = new FakeFileStorage();
  prices = new FakeCustomerPriceSource();
  ids = 0;
});

const code = (result: { ok: boolean; error?: { code: string } }) => (result.ok ? null : result.error?.code);

async function seedProduct() {
  const created = await makeCreateProduct({ catalog })(admin, productInput);
  if (!created.ok) throw new Error("seed failed");
  return created.value.productId;
}

async function seedFormat(productId: string, input: Record<string, string> = formatInput) {
  const created = await makeCreateFormat({ catalog })(admin, productId, input);
  if (!created.ok) throw new Error(`seed failed: ${created.error.code}`);
  return created.value.formatId;
}

describe("product management", () => {
  it("is admin-only", async () => {
    expect(code(await makeCreateProduct({ catalog })(customer("ACTIVE"), productInput))).toBe("ADMIN_ROLE_REQUIRED");
    expect(code(await makeListProducts({ catalog })(null, {}))).toBe("AUTHENTICATION_REQUIRED");
  });

  it("creates a product with a normalized SKU", async () => {
    const id = await seedProduct();
    expect(catalog.products.get(id)).toMatchObject({ sku: "CHO-001", vatRateBp: 1000, isAvailable: true, description: null });
  });

  it("reports invalid fields and SKUs as field errors", async () => {
    const result = await makeCreateProduct({ catalog })(admin, { ...productInput, sku: "con espacio", name: "" });
    expect(!result.ok && result.error.details).toMatchObject({ sku: "invalid_sku", name: "required" });
  });

  it("rejects a duplicate SKU", async () => {
    await seedProduct();
    expect(code(await makeCreateProduct({ catalog })(admin, { ...productInput, sku: "CHO-001" }))).toBe("SKU_ALREADY_EXISTS");
  });

  it("updates fields including availability (unchecked box = unavailable)", async () => {
    const id = await seedProduct();
    const { isAvailable: _ignored, ...withoutCheckbox } = productInput;
    const result = await makeUpdateProduct({ catalog })(admin, id, { ...withoutCheckbox, name: "Chorizo santarrosano", vatRateBp: "2100" });
    expect(result.ok).toBe(true);
    expect(catalog.products.get(id)).toMatchObject({ name: "Chorizo santarrosano", vatRateBp: 2100, isAvailable: false });
  });

  it("archives and restores", async () => {
    const id = await seedProduct();
    expect((await makeArchiveProduct({ catalog, clock })(admin, id)).ok).toBe(true);
    expect(catalog.products.get(id)?.archivedAt).toEqual(NOW);
    expect(code(await makeArchiveProduct({ catalog, clock })(admin, id))).toBe("PRODUCT_ALREADY_ARCHIVED");
    expect((await makeRestoreProduct({ catalog })(admin, id)).ok).toBe(true);
  });

  it("returns PRODUCT_NOT_FOUND for unknown or malformed ids", async () => {
    expect(code(await makeGetProduct({ catalog })(admin, "00000000-0000-4000-8000-000000000999"))).toBe("PRODUCT_NOT_FOUND");
    expect(code(await makeGetProduct({ catalog })(admin, "nope"))).toBe("PRODUCT_NOT_FOUND");
  });
});

describe("format management", () => {
  it("creates a weight format with decimal rules", async () => {
    const productId = await seedProduct();
    const formatId = await seedFormat(productId, { ...formatInput, name: "Kilo", unit: "KILOGRAM", decimals: "2", minimum: "0,5", step: "0,25" });
    expect(catalog.formats.get(formatId)).toMatchObject({ unit: "KILOGRAM", decimals: 2, minimumMilli: 500, stepMilli: 250, sortOrder: 0 });
  });

  it("stores an optional nominal weight for package formats and clears it when emptied", async () => {
    const productId = await seedProduct();
    const formatId = await seedFormat(productId, { ...formatInput, nominalWeight: "0,5" });
    expect(catalog.formats.get(formatId)?.nominalWeightMilli).toBe(500);
    expect(catalog.formats.get(await seedFormat(productId))?.nominalWeightMilli).toBeNull();
    await makeUpdateFormat({ catalog })(admin, productId, formatId, { ...formatInput, nominalWeight: "" });
    expect(catalog.formats.get(formatId)?.nominalWeightMilli).toBeNull();
  });

  it("reports nominal weight errors on their field", async () => {
    const productId = await seedProduct();
    const kilo = { ...formatInput, unit: "KILOGRAM", decimals: "2", minimum: "0,5", step: "0,25", nominalWeight: "1" };
    const notAllowed = await makeCreateFormat({ catalog })(admin, productId, kilo);
    expect(!notAllowed.ok && notAllowed.error.details).toEqual({ nominalWeight: "nominal_weight_not_allowed" });
    const invalid = await makeCreateFormat({ catalog })(admin, productId, { ...formatInput, nominalWeight: "0" });
    expect(!invalid.ok && invalid.error.details).toEqual({ nominalWeight: "invalid_nominal_weight" });
  });

  it("maps quantity rule errors to the offending field", async () => {
    const productId = await seedProduct();
    const result = await makeCreateFormat({ catalog })(admin, productId, { ...formatInput, minimum: "3", step: "2" });
    expect(!result.ok && result.error.details).toEqual({ minimum: "invalid_quantity_minimum" });
  });

  it("refuses formats for unknown or archived products", async () => {
    expect(code(await makeCreateFormat({ catalog })(admin, "00000000-0000-4000-8000-000000000999", formatInput))).toBe("PRODUCT_NOT_FOUND");
    const productId = await seedProduct();
    await makeArchiveProduct({ catalog, clock })(admin, productId);
    expect(code(await makeCreateFormat({ catalog })(admin, productId, formatInput))).toBe("PRODUCT_ARCHIVED");
  });

  it("updates, archives and restores a format of the product", async () => {
    const productId = await seedProduct();
    const formatId = await seedFormat(productId);
    const updated = await makeUpdateFormat({ catalog })(admin, productId, formatId, { ...formatInput, name: "Caja 6 paquetes", unit: "BOX", sortOrder: "2" });
    expect(updated.ok).toBe(true);
    expect(catalog.formats.get(formatId)).toMatchObject({ name: "Caja 6 paquetes", unit: "BOX", sortOrder: 2 });
    expect((await makeArchiveFormat({ catalog, clock })(admin, productId, formatId)).ok).toBe(true);
    expect(code(await makeArchiveFormat({ catalog, clock })(admin, productId, formatId))).toBe("FORMAT_ALREADY_ARCHIVED");
    expect((await makeRestoreFormat({ catalog })(admin, productId, formatId)).ok).toBe(true);
  });

  it("does not touch a format through another product's id", async () => {
    const productA = await seedProduct();
    const formatId = await seedFormat(productA);
    const productB = (await makeCreateProduct({ catalog })(admin, { ...productInput, sku: "ARE-01" })) as { ok: true; value: { productId: string } };
    expect(code(await makeArchiveFormat({ catalog, clock })(admin, productB.value.productId, formatId))).toBe("FORMAT_NOT_FOUND");
  });
});

describe("product images", () => {
  const upload = () => makeUploadProductImage({ catalog, storage, newId });

  it("stores the file under a generated key and records it", async () => {
    const productId = await seedProduct();
    const result = await upload()(admin, productId, { bytes: PNG, altText: "Chorizo a la brasa" });
    expect(result.ok).toBe(true);
    const [image] = catalog.images.values();
    expect(image).toMatchObject({ productId, contentType: "image/png", altText: "Chorizo a la brasa" });
    expect(image?.storageKey).toBe(`products/${productId}/key-1`);
    expect(storage.objects.has(image?.storageKey ?? "")).toBe(true);
  });

  it("rejects disallowed files before storing anything", async () => {
    const productId = await seedProduct();
    const result = await upload()(admin, productId, { bytes: new TextEncoder().encode("<svg/>"), altText: null });
    expect(code(result)).toBe("IMAGE_TYPE_NOT_ALLOWED");
    expect(storage.objects.size).toBe(0);
  });

  it("removes the stored file when recording it fails", async () => {
    const productId = await seedProduct();
    catalog.failOnAddImage = true;
    await expect(upload()(admin, productId, { bytes: PNG, altText: null })).rejects.toThrow();
    expect(storage.objects.size).toBe(0);
  });

  it("deletes the record and the file", async () => {
    const productId = await seedProduct();
    await upload()(admin, productId, { bytes: PNG, altText: null });
    const [image] = catalog.images.values();
    expect((await makeDeleteProductImage({ catalog, storage })(admin, image?.id ?? "")).ok).toBe(true);
    expect(catalog.images.size).toBe(0);
    expect(storage.objects.size).toBe(0);
  });

  it("serves images to admins and active customers only", async () => {
    const productId = await seedProduct();
    await upload()(admin, productId, { bytes: PNG, altText: null });
    const [image] = catalog.images.values();
    const get = makeGetProductImage({ catalog, storage });
    expect((await get(admin, image?.id ?? "")).ok).toBe(true);
    expect((await get(customer("ACTIVE"), image?.id ?? "")).ok).toBe(true);
    expect(code(await get(customer("PENDING_APPROVAL"), image?.id ?? ""))).toBe("CUSTOMER_NOT_ACTIVE");
    expect(code(await get(null, image?.id ?? ""))).toBe("AUTHENTICATION_REQUIRED");
    expect(code(await get(admin, "00000000-0000-4000-8000-000000000999"))).toBe("IMAGE_NOT_FOUND");
  });

  it("answers «unchanged» to a browser that already has the image, without downloading it again", async () => {
    const productId = await seedProduct();
    await upload()(admin, productId, { bytes: PNG, altText: null });
    const [image] = catalog.images.values();
    const id = image?.id ?? "";
    const get = makeGetProductImage({ catalog, storage });

    const first = await get(customer("ACTIVE"), id);
    if (!first.ok || first.value.notModified) throw new Error("expected the bytes");
    expect(first.value.etag).toBe(`"${id}"`);
    const readsAfterFirst = storage.reads;

    const again = await get(customer("ACTIVE"), id, { ifNoneMatch: first.value.etag });
    expect(again).toEqual({ ok: true, value: { notModified: true, etag: first.value.etag } });
    expect(storage.reads).toBe(readsAfterFirst);
  });

  it("still checks who asks and whether the image exists before answering «unchanged»", async () => {
    const productId = await seedProduct();
    await upload()(admin, productId, { bytes: PNG, altText: null });
    const [image] = catalog.images.values();
    const etag = `"${image?.id}"`;
    const get = makeGetProductImage({ catalog, storage });
    expect(code(await get(null, image?.id ?? "", { ifNoneMatch: etag }))).toBe("AUTHENTICATION_REQUIRED");
    expect(code(await get(customer("PENDING_APPROVAL"), image?.id ?? "", { ifNoneMatch: "*" }))).toBe("CUSTOMER_NOT_ACTIVE");
    expect(code(await get(admin, "00000000-0000-4000-8000-000000000999", { ifNoneMatch: "*" }))).toBe("IMAGE_NOT_FOUND");
  });
});

describe("customer catalog", () => {
  it("requires an active customer", async () => {
    const browse = makeBrowseCatalog({ catalog, prices });
    expect(code(await browse(customer("PENDING_APPROVAL"), {}))).toBe("CUSTOMER_NOT_ACTIVE");
    expect(code(await browse(admin, {}))).toBe("CUSTOMER_ROLE_REQUIRED");
  });

  it("shows only formats priced in the customer's list, with net and gross prices", async () => {
    const productId = await seedProduct();
    const priced = await seedFormat(productId);
    await seedFormat(productId, { ...formatInput, name: "Sin precio" });
    const unpricedProduct = (await makeCreateProduct({ catalog })(admin, { ...productInput, sku: "ARE-01" })) as { ok: true; value: { productId: string } };
    await seedFormat(unpricedProduct.value.productId);
    prices.prices.set(priced, Money.fromCents(1250));

    const result = await makeBrowseCatalog({ catalog, prices })(customer("ACTIVE"), { search: " chorizo " });
    expect(catalog.lastCatalogFilter).toEqual({ search: "chorizo" });
    expect(result.ok && result.value).toHaveLength(1);
    const [entry] = result.ok ? result.value : [];
    expect(entry?.formats).toHaveLength(1);
    expect(entry?.formats[0]).toMatchObject({ id: priced, minimum: "1", step: "1", orderable: true, nominalWeightMilli: null });
    expect(entry?.formats[0]?.netPrice.cents).toBe(1250n);
    expect(entry?.formats[0]?.grossPrice.cents).toBe(1375n);
  });

  it("marks formats of unavailable products as not orderable", async () => {
    const productId = await seedProduct();
    const formatId = await seedFormat(productId);
    prices.prices.set(formatId, Money.fromCents(500));
    await makeUpdateProduct({ catalog })(admin, productId, { ...productInput, isAvailable: undefined });
    const result = await makeGetCatalogProduct({ catalog, prices })(customer("ACTIVE"), productId);
    expect(result.ok && result.value.formats[0]?.orderable).toBe(false);
  });

  it("hides a product without priced formats from the detail page", async () => {
    const productId = await seedProduct();
    await seedFormat(productId);
    expect(code(await makeGetCatalogProduct({ catalog, prices })(customer("ACTIVE"), productId))).toBe("PRODUCT_NOT_FOUND");
  });
});
