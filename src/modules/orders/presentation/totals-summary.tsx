import type { Money } from "@/shared/kernel/money";
import type { VatBreakdownEntry } from "@/shared/kernel/vat";
import { formatEuros, formatPercentFromBasisPoints } from "@/shared/ui/lib/money-format";

interface TotalsSummaryProps {
  readonly taxBase: Money;
  readonly breakdown: readonly VatBreakdownEntry[];
  readonly vatTotal: Money;
  readonly total: Money;
}

/** Tax base, VAT per rate (ADR-0007) and total. */
export function TotalsSummary({ taxBase, breakdown, vatTotal, total }: TotalsSummaryProps) {
  return (
    <dl className="grid gap-1 text-sm sm:ml-auto sm:w-80" aria-label="Totales">
      <div className="flex justify-between">
        <dt>Base imponible</dt>
        <dd data-testid="tax-base">{formatEuros(taxBase)}</dd>
      </div>
      {breakdown.map((entry) => (
        <div key={entry.vatRate.basisPoints} className="text-muted-foreground flex justify-between">
          <dt>
            IVA {formatPercentFromBasisPoints(entry.vatRate.basisPoints)} sobre {formatEuros(entry.taxBase)}
          </dt>
          <dd>{formatEuros(entry.vatAmount)}</dd>
        </div>
      ))}
      {breakdown.length > 1 ? (
        <div className="flex justify-between">
          <dt>Total IVA</dt>
          <dd>{formatEuros(vatTotal)}</dd>
        </div>
      ) : null}
      <div className="flex justify-between border-t pt-1 text-base font-semibold">
        <dt>Total</dt>
        <dd data-testid="order-total">{formatEuros(total)}</dd>
      </div>
    </dl>
  );
}
