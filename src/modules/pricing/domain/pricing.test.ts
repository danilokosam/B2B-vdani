import { describe, expect, it } from "vitest";
import { Money } from "@/shared/kernel/money";
import { grossUnitPrice, parseNetPrice } from "./price";
import { archivePriceList, restorePriceList, type PriceListDetail } from "./price-list";

const code = (result: { ok: boolean; error?: { code: string } }) => (result.ok ? null : result.error?.code);

describe("parseNetPrice", () => {
  it("accepts euros with comma or dot and stores cents", () => {
    const parsed = parseNetPrice("12,50");
    expect(parsed.ok && parsed.value.cents).toBe(1250n);
    expect(parseNetPrice(" 3.4 ").ok && parseNetPrice("3.4")).toMatchObject({ ok: true });
  });

  it.each([
    ["abc", "INVALID_PRICE"],
    ["1,234", "INVALID_PRICE"],
    ["-1", "INVALID_PRICE"],
    ["0", "PRICE_MUST_BE_POSITIVE"],
    ["0,00", "PRICE_MUST_BE_POSITIVE"],
    ["100000000", "PRICE_TOO_HIGH"],
  ])("rejects %j with %s", (input, expected) => {
    expect(code(parseNetPrice(input))).toBe(expected);
  });
});

describe("grossUnitPrice", () => {
  it("adds VAT rounded half up to the cent (display only)", () => {
    expect(grossUnitPrice(Money.fromCents(1250), 1000).cents).toBe(1375n);
    expect(grossUnitPrice(Money.fromCents(1005), 2100).cents).toBe(1216n); // 12.1605 → 12.16
    expect(grossUnitPrice(Money.fromCents(999), 0).cents).toBe(999n);
  });
});

describe("price list archive", () => {
  const list: PriceListDetail = { id: "l1", name: "Restauración", description: null, archivedAt: null };
  const at = new Date("2026-12-06T10:00:00Z");

  it("refuses to archive a list assigned to customers", () => {
    expect(code(archivePriceList(list, { assignedCustomers: 2, at }))).toBe("PRICE_LIST_IN_USE");
  });

  it("archives an unused list and restores it", () => {
    const archived = archivePriceList(list, { assignedCustomers: 0, at });
    expect(archived.ok && archived.value.archivedAt).toEqual(at);
    expect(code(archivePriceList({ ...list, archivedAt: at }, { assignedCustomers: 0, at }))).toBe(
      "PRICE_LIST_ALREADY_ARCHIVED",
    );
    expect(code(restorePriceList(list))).toBe("PRICE_LIST_NOT_ARCHIVED");
  });
});
