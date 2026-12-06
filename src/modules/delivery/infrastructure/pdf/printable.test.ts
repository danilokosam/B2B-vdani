import { describe, expect, it } from "vitest";
import { Money } from "@/shared/kernel/money";
import type { DeliveryNoteDocument } from "../../application/ports";
import { toPrintable } from "./printable";

const document = (over: Partial<DeliveryNoteDocument> = {}): DeliveryNoteDocument => ({
  number: "ALB-2027-000001",
  issuedAt: new Date("2026-12-31T23:30:00Z"),
  valued: false,
  voided: null,
  observations: "Faltó un paquete",
  snapshot: {
    supplier: {
      legalName: "Embutidos Antioquia S.L.",
      commercialName: "Antioquia",
      taxId: "B12345674",
      fiscalAddress: { line: "Polígono Sur 4", postalCode: "28914", city: "Leganés", province: "Madrid" },
      phone: "+34 910 000 000",
      email: null,
      logoStorageKey: null,
      mercantileRegistry: null,
      sanitaryRegistryNumber: "10.012345/M",
      legalText: "Conservar entre 0 y 4 °C.",
    },
    customer: { businessName: "Asadero El Fogón", taxId: "B76543210" },
    deliveryAddress: { addressLine: "Calle Mayor 1", city: "Madrid", postalCode: "28001", province: "Madrid", instructions: "Puerta trasera" },
    orderNumber: "PED-2026-000007",
    orderPlacedAt: "2026-12-28T09:00:00.000Z",
    deliveryDate: "2026-12-30",
    routeName: "Norte",
  },
  lines: [
    {
      id: "l1",
      orderItemId: "i1",
      position: 1,
      productName: "Chorizo",
      sku: "CHO-1",
      formatName: "Paquete",
      unit: "PACKAGE",
      decimals: 0,
      nominalWeightMilli: 500,
      requestedMilli: 10_000,
      deliveredMilli: 9000,
      actualWeightMilli: 4680,
      unitPrice: Money.fromCents(1234_56),
      vatRateBp: 1000,
    },
    {
      id: "l2",
      orderItemId: "i2",
      position: 2,
      productName: "Morcilla",
      sku: "MOR-1",
      formatName: "Kilo",
      unit: "KILOGRAM",
      decimals: 2,
      nominalWeightMilli: null,
      requestedMilli: 5000,
      deliveredMilli: 5150,
      actualWeightMilli: null,
      unitPrice: Money.fromCents(1250),
      vatRateBp: 550,
    },
  ],
  logo: null,
  ...over,
});

describe("printable delivery note", () => {
  it("says it is not an invoice and shows the number and dates in the business time zone", () => {
    const printable = toPrintable(document(), "Europe/Madrid");
    expect(printable.notice).toBe("Albarán — no válido como factura");
    expect(printable.number).toBe("ALB-2027-000001");
    expect(printable.meta).toEqual([
      ["Fecha del albarán", "01/01/2027"],
      ["Pedido", "PED-2026-000007"],
      ["Fecha del pedido", "28/12/2026"],
      ["Fecha de entrega", "30/12/2026"],
      ["Ruta", "Norte"],
    ]);
  });

  it("prints supplier, customer and delivery address from the snapshot", () => {
    const printable = toPrintable(document(), "Europe/Madrid");
    expect(printable.supplier).toEqual([
      "Embutidos Antioquia S.L.",
      "Antioquia",
      "CIF/NIF: B12345674",
      "Polígono Sur 4",
      "28914 Leganés (Madrid)",
      "Tel.: +34 910 000 000",
      "RGSEAA: 10.012345/M",
    ]);
    expect(printable.customer).toEqual(["Asadero El Fogón", "CIF/NIF: B76543210"]);
    expect(printable.delivery).toEqual(["Calle Mayor 1", "28001 Madrid (Madrid)", "Puerta trasera"]);
    expect(printable.observations).toBe("Faltó un paquete");
    expect(printable.legalText).toBe("Conservar entre 0 y 4 °C.");
  });

  it("non-valued: requested, delivered and actual weight, no prices", () => {
    const printable = toPrintable(document(), "Europe/Madrid");
    expect(printable.columns).toEqual(["Ref.", "Producto", "Pedido", "Entregado", "Peso real"]);
    expect(printable.rows).toEqual([
      ["CHO-1", "Chorizo · Paquete (≈ 0,5 kg/paq.)", "10 paq.", "9 paq.", "4,68 kg"],
      ["MOR-1", "Morcilla · Kilo", "5,00 kg", "5,15 kg", ""],
    ]);
    expect(printable.pricesNote).toBeNull();
  });

  it("valued: adds unit price and VAT rate per line, but no amounts or totals", () => {
    const printable = toPrintable(document({ valued: true }), "Europe/Madrid");
    expect(printable.columns).toEqual(["Ref.", "Producto", "Pedido", "Entregado", "Peso real", "Precio unit.", "IVA"]);
    expect(printable.rows.map((row) => row.slice(5))).toEqual([
      ["1.234,56 €", "10 %"],
      ["12,50 €", "5,5 %"],
    ]);
    expect(printable.pricesNote).toBe("Precios unitarios sin IVA. Este albarán no incluye importes ni totales.");
  });

  it("marks voided notes with the date and reason", () => {
    const printable = toPrintable(document({ voided: { at: new Date("2027-01-02T10:00:00Z"), reason: "Peso mal anotado" } }), "Europe/Madrid");
    expect(printable.voided).toEqual({ label: "ANULADO", detail: "Anulado el 02/01/2027. Motivo: Peso mal anotado" });
    expect(toPrintable(document(), "Europe/Madrid").voided).toBeNull();
  });
});
