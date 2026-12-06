import type { Money } from "@/shared/kernel/money";
import { formatEuros, formatPercentFromBasisPoints } from "../lib/money-format";

/** Company display preference (ADR-0019 §4); never changes stored values or calculations. */
export type PriceDisplay = "NET_PLUS_VAT" | "VAT_INCLUSIVE";

interface UnitPriceProps {
  readonly net: Money;
  /** Net plus VAT, rounded per unit: display only (totals are computed per VAT group). */
  readonly gross: Money;
  readonly vatRateBp: number;
  readonly unit: string;
  readonly display: PriceDisplay;
}

/** A unit price shown first as the company prefers, with the other figure as secondary text. */
export function UnitPrice({ net, gross, vatRateBp, unit, display }: UnitPriceProps) {
  const vat = formatPercentFromBasisPoints(vatRateBp);
  if (display === "VAT_INCLUSIVE") {
    return (
      <span className="grid">
        <span className="font-semibold" data-testid="unit-price">
          {formatEuros(gross)} <span className="text-muted-foreground text-xs font-normal">/ {unit} IVA incl.</span>
        </span>
        <span className="text-muted-foreground text-xs">
          {formatEuros(net)} sin IVA ({vat})
        </span>
      </span>
    );
  }
  return (
    <span className="grid">
      <span className="font-semibold" data-testid="unit-price">
        {formatEuros(net)} <span className="text-muted-foreground text-xs font-normal">/ {unit} + IVA</span>
      </span>
      <span className="text-muted-foreground text-xs">
        {formatEuros(gross)} con IVA ({vat})
      </span>
    </span>
  );
}
