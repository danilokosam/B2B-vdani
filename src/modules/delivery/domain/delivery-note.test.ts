import { describe, expect, it } from "vitest";
import { Money } from "@/shared/kernel/money";
import {
  canHaveDeliveryNote,
  checkDraft,
  checkVoidable,
  draftLinesFrom,
  formatDeliveryNoteNumber,
  recordDelivery,
  type DeliveryNoteLine,
  type DeliveryNoteSource,
} from "./delivery-note";

const item = (over: Partial<DeliveryNoteSource> = {}): DeliveryNoteSource => ({
  orderItemId: "i1",
  productName: "Chorizo",
  sku: "CHO-1",
  formatName: "Paquete ~500 g",
  unit: "PACKAGE",
  decimals: 0,
  nominalWeightMilli: 500,
  quantityMilli: 10_000,
  unitPrice: Money.fromCents(400),
  vatRateBp: 1000,
  ...over,
});

const line = (over: Partial<DeliveryNoteLine> = {}): DeliveryNoteLine => ({ ...draftLinesFrom([item()])[0]!, id: "l1", ...over });
const code = (result: { ok: boolean; error?: { code: string } }) => (result.ok ? null : (result.error?.code ?? null));

describe("delivery notes: when", () => {
  it("are possible once the order is being prepared, and until it is delivered", () => {
    expect(["PREPARING", "READY_FOR_DELIVERY", "IN_DELIVERY", "DELIVERED"].every(canHaveDeliveryNote)).toBe(true);
    expect(["PENDING", "CONFIRMED", "CANCELLED"].some(canHaveDeliveryNote)).toBe(false);
  });

  it("are numbered ALB-YYYY-NNNNNN", () => {
    expect(formatDeliveryNoteNumber(2026, 42)).toBe("ALB-2026-000042");
  });
});

describe("draft lines (ADR-0019)", () => {
  it("copy the order line, with the delivered quantity starting at the requested one and no actual weight", () => {
    expect(draftLinesFrom([item(), item({ orderItemId: "i2", unit: "KILOGRAM", decimals: 2, nominalWeightMilli: null, quantityMilli: 5000 })])).toEqual([
      expect.objectContaining({ orderItemId: "i1", position: 1, requestedMilli: 10_000, deliveredMilli: 10_000, actualWeightMilli: null, nominalWeightMilli: 500 }),
      expect.objectContaining({ orderItemId: "i2", position: 2, requestedMilli: 5000, deliveredMilli: 5000, actualWeightMilli: null }),
    ]);
  });
});

describe("recording what was delivered", () => {
  it("keeps requested quantity, delivered quantity and actual weight independent", () => {
    const recorded = recordDelivery(line(), { delivered: "9", actualWeight: "4,68" });
    expect(recorded.ok && recorded.value).toMatchObject({ requestedMilli: 10_000, deliveredMilli: 9000, actualWeightMilli: 4680, nominalWeightMilli: 500 });
  });

  it("accepts zero (not delivered) and any measured amount, without the format's minimum or increment", () => {
    expect(recordDelivery(line(), { delivered: "0", actualWeight: "" }).ok).toBe(true);
    const kilo = line({ unit: "KILOGRAM", decimals: 2, nominalWeightMilli: null, requestedMilli: 5000 });
    const measured = recordDelivery(kilo, { delivered: "5,15", actualWeight: "" });
    expect(measured.ok && measured.value.deliveredMilli).toBe(5150);
  });

  it("explains invalid delivered quantities", () => {
    expect(code(recordDelivery(line(), { delivered: "9,5", actualWeight: "" }))).toBe("QUANTITY_PRECISION_EXCEEDED");
    expect(code(recordDelivery(line(), { delivered: "nueve", actualWeight: "" }))).toBe("INVALID_QUANTITY_FORMAT");
    expect(code(recordDelivery(line(), { delivered: "", actualWeight: "" }))).toBe("INVALID_QUANTITY_FORMAT");
    expect(code(recordDelivery(line(), { delivered: "100000", actualWeight: "" }))).toBe("QUANTITY_TOO_LARGE");
  });

  it("allows an actual weight only on lines with a nominal weight and something delivered", () => {
    const fixed = line({ nominalWeightMilli: null });
    expect(code(recordDelivery(fixed, { delivered: "9", actualWeight: "4" }))).toBe("ACTUAL_WEIGHT_NOT_ALLOWED");
    expect(code(recordDelivery(line(), { delivered: "0", actualWeight: "4" }))).toBe("ACTUAL_WEIGHT_NOT_ALLOWED");
    for (const weight of ["0", "-1", "4,6789", "mucho", "100000"]) {
      expect(code(recordDelivery(line(), { delivered: "9", actualWeight: weight })), weight).toBe("INVALID_ACTUAL_WEIGHT");
    }
  });
});

describe("lifecycle", () => {
  it("only drafts can be edited, issued or discarded", () => {
    expect(checkDraft({ status: "DRAFT" }).ok).toBe(true);
    expect(code(checkDraft({ status: "ISSUED" }))).toBe("DELIVERY_NOTE_NOT_DRAFT");
  });

  it("only issued notes can be voided, and a reason is required", () => {
    expect(checkVoidable({ status: "ISSUED" }, "Cantidad mal anotada").ok).toBe(true);
    expect(code(checkVoidable({ status: "ISSUED" }, "  "))).toBe("VOID_REASON_REQUIRED");
    expect(code(checkVoidable({ status: "DRAFT" }, "x"))).toBe("DELIVERY_NOTE_NOT_ISSUED");
    expect(code(checkVoidable({ status: "VOIDED" }, "x"))).toBe("DELIVERY_NOTE_NOT_ISSUED");
  });
});
