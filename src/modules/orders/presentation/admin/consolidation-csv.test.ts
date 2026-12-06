import { describe, expect, it } from "vitest";
import { LocalDate } from "@/shared/kernel/local-date";
import type { ConsolidationView } from "../../application/administration";
import { consolidationCsv } from "./consolidation-csv";

const view: ConsolidationView = {
  date: LocalDate.fromParts(2026, 12, 9),
  includePending: false,
  statuses: ["CONFIRMED", "PREPARING", "READY_FOR_DELIVERY"],
  lines: [
    {
      formatId: "f1",
      productName: "Chorizo; picante",
      sku: "CHO-1",
      formatName: 'Paquete "500 g"',
      unit: "PACKAGE",
      decimals: 0,
      totalMilli: 12_000,
      orderCount: 2,
      orders: [
        { orderId: "o1", orderNumber: "PED-2026-000001", customerBusinessName: "=HYPERLINK(\"x\")", status: "CONFIRMED", quantityMilli: 10_000 },
        { orderId: "o2", orderNumber: "PED-2026-000002", customerBusinessName: "Bar Sol", status: "PREPARING", quantityMilli: 2000 },
      ],
    },
    {
      formatId: "f2",
      productName: "Morcilla",
      sku: "-MOR",
      formatName: "Kilo",
      unit: "KILOGRAM",
      decimals: 2,
      totalMilli: 1250,
      orderCount: 1,
      orders: [{ orderId: "o2", orderNumber: "PED-2026-000002", customerBusinessName: "Bar Sol", status: "PREPARING", quantityMilli: 1250 }],
    },
  ],
};

const UNITS = { UNIT: "ud.", PACKAGE: "paq.", BOX: "caja", KILOGRAM: "kg", LITER: "l" } as const;

describe("consolidation CSV", () => {
  it("guards cells that a spreadsheet would run as formulas", () => {
    const line = view.lines[1];
    if (!line) throw new Error("fixture");
    const csv = consolidationCsv({ ...view, lines: [{ ...line, productName: "+SUM(A1)", formatName: "@x", sku: "=1" }] }, UNITS);
    expect(csv.split("\r\n")[1]).toContain(";'=1;'+SUM(A1);'@x;");
  });

  it("is a Spanish spreadsheet file: BOM, semicolons, decimal commas, CRLF, one row per format", () => {
    const csv = consolidationCsv(view, UNITS);
    expect(csv.startsWith("\uFEFF")).toBe(true);
    const rows = csv.slice(1).split("\r\n");
    expect(rows[0]).toBe("Fecha de entrega;Referencia;Producto;Formato;Unidad;Cantidad total;Pedidos;Detalle");
    expect(rows[1]).toBe(
      '2026-12-09;CHO-1;"Chorizo; picante";"Paquete ""500 g""";paq.;12;2;"PED-2026-000001 =HYPERLINK(""x""): 10 · PED-2026-000002 Bar Sol: 2"',
    );
    expect(rows[2]).toBe("2026-12-09;'-MOR;Morcilla;Kilo;kg;1,25;1;PED-2026-000002 Bar Sol: 1,25");
    expect(rows).toHaveLength(4);
    expect(rows[3]).toBe("");
  });
});
