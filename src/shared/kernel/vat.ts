import { validationError, type AppError } from "./errors";
import { Money } from "./money";
import type { Quantity } from "./quantity";
import { err, ok, type Result } from "./result";

const MAX_BASIS_POINTS = 10_000;

/**
 * A VAT (IVA) rate in basis points: 2100 = 21%, 1000 = 10%, 400 = 4%.
 * Each product defines its own rate; orders copy it at creation time so
 * later rate changes never alter history. See ADR-0007 and ADR-0009.
 */
export class VatRate {
  private constructor(readonly basisPoints: number) {}

  static fromBasisPoints(basisPoints: number): Result<VatRate, AppError> {
    if (!Number.isInteger(basisPoints) || basisPoints < 0 || basisPoints > MAX_BASIS_POINTS) {
      return err(validationError("INVALID_VAT_RATE", "VAT rate must be an integer between 0 and 10000 basis points"));
    }
    return ok(new VatRate(basisPoints));
  }
}

export interface TaxableLine {
  /** Line amount excluding VAT, already rounded to the cent. */
  readonly net: Money;
  readonly vatRate: VatRate;
}

export interface VatBreakdownEntry {
  readonly vatRate: VatRate;
  readonly taxBase: Money;
  readonly vatAmount: Money;
}

export interface TaxTotals {
  readonly taxBase: Money;
  readonly breakdown: readonly VatBreakdownEntry[];
  readonly vatTotal: Money;
  readonly total: Money;
}

/** Net line amount: net unit price x quantity, rounded half up to the cent (rule 1, ADR-0007). */
export function calculateLineNet(netUnitPrice: Money, quantity: Quantity): Money {
  return netUnitPrice.multiplyByQuantity(quantity);
}

/**
 * Document totals. Line nets are grouped by VAT rate, and VAT is rounded once
 * per group (rule 2, ADR-0007), which is how Spanish invoices present the tax
 * breakdown and avoids accumulating per-line rounding differences.
 */
export function calculateTaxTotals(lines: readonly TaxableLine[]): TaxTotals {
  const groups = new Map<number, { vatRate: VatRate; taxBase: Money }>();
  for (const line of lines) {
    const key = line.vatRate.basisPoints;
    const group = groups.get(key);
    groups.set(key, { vatRate: line.vatRate, taxBase: (group?.taxBase ?? Money.zero()).add(line.net) });
  }

  const breakdown = [...groups.values()]
    .sort((a, b) => b.vatRate.basisPoints - a.vatRate.basisPoints)
    .map(({ vatRate, taxBase }) => ({ vatRate, taxBase, vatAmount: taxBase.applyRate(vatRate.basisPoints) }));

  const taxBase = Money.sum(breakdown.map((entry) => entry.taxBase));
  const vatTotal = Money.sum(breakdown.map((entry) => entry.vatAmount));
  return { taxBase, breakdown, vatTotal, total: taxBase.add(vatTotal) };
}
