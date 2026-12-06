import { deflateSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { Money } from "@/shared/kernel/money";
import type { DeliveryNoteDocument } from "../../application/ports";
import { ReactPdfDeliveryNoteRenderer } from "./react-pdf-delivery-note-renderer";

/** A valid 1×1 PNG, built here so the test needs no fixture file. */
function onePixelPng(): Uint8Array {
  const crcTable = Array.from({ length: 256 }, (_, n) => {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
  });
  const crc = (bytes: Buffer) => {
    let c = 0xffffffff;
    for (const byte of bytes) c = (crcTable[(c ^ byte) & 0xff] ?? 0) ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
  const chunk = (type: string, data: Buffer) => {
    const length = Buffer.alloc(4);
    length.writeUInt32BE(data.length);
    const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
    const sum = Buffer.alloc(4);
    sum.writeUInt32BE(crc(body));
    return Buffer.concat([length, body, sum]);
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(1, 0);
  header.writeUInt32BE(1, 4);
  header[8] = 8; // bit depth
  header[9] = 2; // RGB
  return new Uint8Array(
    Buffer.concat([
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      chunk("IHDR", header),
      chunk("IDAT", deflateSync(Buffer.from([0, 200, 30, 30]))),
      chunk("IEND", Buffer.alloc(0)),
    ]),
  );
}

const document: DeliveryNoteDocument = {
  number: "ALB-2027-000001",
  issuedAt: new Date("2027-01-01T10:00:00Z"),
  valued: true,
  voided: { at: new Date("2027-01-02T10:00:00Z"), reason: "Error" },
  observations: "Sin incidencias",
  snapshot: {
    supplier: {
      legalName: "Embutidos Antioquia S.L.",
      commercialName: null,
      taxId: "B12345674",
      fiscalAddress: { line: "Polígono Sur 4", postalCode: "28914", city: "Leganés", province: "Madrid" },
      phone: null,
      email: null,
      logoStorageKey: "company/logo-x",
      mercantileRegistry: "Registro Mercantil de Madrid, tomo 1",
      sanitaryRegistryNumber: null,
      legalText: "Conservar en frío.",
    },
    customer: { businessName: "Asadero", taxId: "B76543210" },
    deliveryAddress: { addressLine: "Calle Mayor 1", city: "Madrid", postalCode: "28001", province: "Madrid", instructions: null },
    orderNumber: "PED-2026-000007",
    orderPlacedAt: "2026-12-28T09:00:00.000Z",
    deliveryDate: "2027-01-01",
    routeName: null,
  },
  lines: Array.from({ length: 40 }, (_, i) => ({
    id: `l${i}`,
    orderItemId: `i${i}`,
    position: i + 1,
    productName: `Producto ${i}`,
    sku: `SKU-${i}`,
    formatName: "Paquete",
    unit: "PACKAGE" as const,
    decimals: 0,
    nominalWeightMilli: 500,
    requestedMilli: 2000,
    deliveredMilli: 2000,
    actualWeightMilli: 1010,
    unitPrice: Money.fromCents(450),
    vatRateBp: 1000,
  })),
  logo: { bytes: onePixelPng(), contentType: "image/png" },
};

describe("ReactPdfDeliveryNoteRenderer", () => {
  it("renders a multi-page PDF with logo, valued columns and the voided mark", async () => {
    const bytes = await new ReactPdfDeliveryNoteRenderer("Europe/Madrid").render(document);
    const text = Buffer.from(bytes).toString("latin1");
    expect(text.startsWith("%PDF-")).toBe(true);
    expect(text).toContain("/Subtype /Image");
    expect(text.match(/\/Type \/Page\b/g)?.length ?? 0).toBeGreaterThan(1);
  }, 30_000);

  it("renders a non-valued note without a logo", async () => {
    const bytes = await new ReactPdfDeliveryNoteRenderer("Europe/Madrid").render({ ...document, valued: false, voided: null, logo: null, lines: document.lines.slice(0, 2) });
    expect(Buffer.from(bytes).toString("latin1")).not.toContain("/Subtype /Image");
  }, 30_000);
});
