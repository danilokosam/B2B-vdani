import { describe, expect, it } from "vitest";
import { detectImageType, imageEtag, isImageUnchanged, validateImageUpload, MAX_IMAGE_BYTES, MAX_IMAGES_PER_PRODUCT } from "./product-image";
import { buildFormatRule, archiveFormat, parseNominalWeight, restoreFormat, saleTypeOf, type ProductFormat } from "./product-format";
import { archiveProduct, normalizeSku, restoreProduct, type Product } from "./product";

const at = new Date("2026-12-06T10:00:00Z");

const product = (overrides: Partial<Product> = {}): Product => ({
  id: "p1",
  sku: "CHO-001",
  name: "Chorizo antioqueño",
  description: null,
  vatRateBp: 1000,
  isAvailable: true,
  archivedAt: null,
  createdAt: at,
  ...overrides,
});

const format = (overrides: Partial<ProductFormat> = {}): ProductFormat => ({
  id: "f1",
  productId: "p1",
  name: "Paquete 5 unidades",
  unit: "PACKAGE",
  decimals: 0,
  minimumMilli: 1000,
  stepMilli: 1000,
  isAvailable: true,
  sortOrder: 0,
  nominalWeightMilli: null,
  archivedAt: null,
  ...overrides,
});

const code = (result: { ok: boolean; error?: { code: string } }) => (result.ok ? null : result.error?.code);

describe("normalizeSku", () => {
  it("trims and uppercases", () => {
    expect(normalizeSku("  cho-001 ")).toEqual({ ok: true, value: "CHO-001" });
  });

  it.each(["", "con espacio", "Ñ-01", "-ABC", "A".repeat(41), "a/b"])("rejects %j", (input) => {
    expect(code(normalizeSku(input))).toBe("INVALID_SKU");
  });

  it("accepts letters, digits, dot, dash and underscore", () => {
    expect(normalizeSku("arepa_maiz.500-g").ok).toBe(true);
  });
});

describe("product archive", () => {
  it("archives and restores", () => {
    const archived = archiveProduct(product(), at);
    expect(archived.ok && archived.value.archivedAt).toEqual(at);
    const restored = archived.ok ? restoreProduct(archived.value) : archived;
    expect(restored.ok && restored.value.archivedAt).toBeNull();
  });

  it("refuses to archive twice or restore an active product", () => {
    expect(code(archiveProduct(product({ archivedAt: at }), at))).toBe("PRODUCT_ALREADY_ARCHIVED");
    expect(code(restoreProduct(product()))).toBe("PRODUCT_NOT_ARCHIVED");
  });
});

describe("buildFormatRule", () => {
  it("parses decimal minimum and increment for weight formats", () => {
    const rule = buildFormatRule({ unit: "KILOGRAM", decimals: 2, minimum: "0,5", step: "0.25" });
    expect(rule).toEqual({ ok: true, value: { unit: "KILOGRAM", decimals: 2, minimumMilli: 500, stepMilli: 250 } });
  });

  it("rejects decimals in a countable format", () => {
    expect(code(buildFormatRule({ unit: "PACKAGE", decimals: 0, minimum: "1,5", step: "1" }))).toBe(
      "QUANTITY_PRECISION_EXCEEDED",
    );
  });

  it("requires the minimum to be a multiple of the increment", () => {
    expect(code(buildFormatRule({ unit: "BOX", decimals: 0, minimum: "3", step: "2" }))).toBe("INVALID_QUANTITY_MINIMUM");
  });

  it("names the offending field so forms can highlight it", () => {
    const bad = buildFormatRule({ unit: "BOX", decimals: 0, minimum: "1", step: "x" });
    expect(!bad.ok && bad.error.details?.field).toBe("step");
    const notMultiple = buildFormatRule({ unit: "BOX", decimals: 0, minimum: "3", step: "2" });
    expect(!notMultiple.ok && notMultiple.error.details?.field).toBe("minimum");
  });

  it("rejects malformed numbers and zero increments", () => {
    expect(code(buildFormatRule({ unit: "BOX", decimals: 0, minimum: "uno", step: "1" }))).toBe("INVALID_QUANTITY_FORMAT");
    expect(code(buildFormatRule({ unit: "BOX", decimals: 0, minimum: "1", step: "0" }))).toBe("INVALID_QUANTITY_STEP");
  });
});

describe("nominal weight (ADR-0019)", () => {
  it("is optional", () => {
    expect(parseNominalWeight("PACKAGE", "")).toEqual({ ok: true, value: null });
    expect(parseNominalWeight("KILOGRAM", "  ")).toEqual({ ok: true, value: null });
  });

  it("parses kilograms with up to three decimals for countable units", () => {
    expect(parseNominalWeight("PACKAGE", "0,5")).toEqual({ ok: true, value: 500 });
    expect(parseNominalWeight("BOX", "2.125")).toEqual({ ok: true, value: 2125 });
    expect(parseNominalWeight("UNIT", "1000")).toEqual({ ok: true, value: 1_000_000 });
  });

  it("is not allowed for kilogram or litre formats", () => {
    expect(code(parseNominalWeight("KILOGRAM", "1"))).toBe("NOMINAL_WEIGHT_NOT_ALLOWED");
    expect(code(parseNominalWeight("LITER", "1"))).toBe("NOMINAL_WEIGHT_NOT_ALLOWED");
  });

  it("rejects zero, more than 1000 kg, extra decimals and text", () => {
    for (const raw of ["0", "1000,001", "0,0005", "medio", "-1"]) {
      expect(code(parseNominalWeight("PACKAGE", raw)), raw).toBe("INVALID_NOMINAL_WEIGHT");
    }
  });

  it("derives the sale type from unit and nominal weight", () => {
    expect(saleTypeOf({ unit: "KILOGRAM", nominalWeightMilli: null })).toBe("BY_WEIGHT");
    expect(saleTypeOf({ unit: "PACKAGE", nominalWeightMilli: 500 })).toBe("NOMINAL_WEIGHT");
    expect(saleTypeOf({ unit: "BOX", nominalWeightMilli: null })).toBe("FIXED_UNITS");
    expect(saleTypeOf({ unit: "LITER", nominalWeightMilli: null })).toBe("FIXED_UNITS");
  });
});

describe("format archive", () => {
  it("archives and restores", () => {
    const archived = archiveFormat(format(), at);
    expect(archived.ok && archived.value.archivedAt).toEqual(at);
    expect(code(archiveFormat(format({ archivedAt: at }), at))).toBe("FORMAT_ALREADY_ARCHIVED");
    expect(code(restoreFormat(format()))).toBe("FORMAT_NOT_ARCHIVED");
  });
});

describe("product images", () => {
  const jpeg = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
  const png = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
  const webp = Uint8Array.from([0x52, 0x49, 0x46, 0x46, 1, 2, 3, 4, 0x57, 0x45, 0x42, 0x50]);
  const gif = Uint8Array.from([0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 0, 0, 0, 0, 0, 0]);

  it("detects allowed types by signature, not by name", () => {
    expect(detectImageType(jpeg)).toBe("image/jpeg");
    expect(detectImageType(png)).toBe("image/png");
    expect(detectImageType(webp)).toBe("image/webp");
    expect(detectImageType(gif)).toBeNull();
    expect(detectImageType(new Uint8Array())).toBeNull();
  });

  it("validates type, size and the per-product limit", () => {
    expect(validateImageUpload({ bytes: png, existingCount: 0 })).toEqual({ ok: true, value: { contentType: "image/png" } });
    expect(code(validateImageUpload({ bytes: gif, existingCount: 0 }))).toBe("IMAGE_TYPE_NOT_ALLOWED");
    const big = new Uint8Array(MAX_IMAGE_BYTES + 1);
    big.set(png);
    expect(code(validateImageUpload({ bytes: big, existingCount: 0 }))).toBe("IMAGE_TOO_LARGE");
    expect(code(validateImageUpload({ bytes: png, existingCount: MAX_IMAGES_PER_PRODUCT }))).toBe("IMAGE_LIMIT_REACHED");
  });
});

describe("image ETag (images never change under the same id)", () => {
  const etag = imageEtag("11111111-1111-4111-8111-111111111111");

  it("is a quoted, strong validator built from the image id", () => {
    expect(etag).toBe("\"11111111-1111-4111-8111-111111111111\"");
  });

  it("recognises the browser's If-None-Match, in every form HTTP allows", () => {
    expect(isImageUnchanged(etag, etag)).toBe(true);
    expect(isImageUnchanged(`W/${etag}`, etag)).toBe(true);
    expect(isImageUnchanged(`"other", ${etag}`, etag)).toBe(true);
    expect(isImageUnchanged("*", etag)).toBe(true);
  });

  it("asks for the bytes when the browser has another image or none", () => {
    expect(isImageUnchanged(null, etag)).toBe(false);
    expect(isImageUnchanged("", etag)).toBe(false);
    expect(isImageUnchanged("\"other\"", etag)).toBe(false);
  });
});
