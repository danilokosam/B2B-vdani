import type { ReactNode } from "react";
import { Badge } from "@/shared/ui/components/badge";
import { Quantity } from "@/shared/kernel/quantity";
import { UnitPrice, type PriceDisplay } from "@/shared/ui/components/unit-price";
import { formatQuantity } from "@/shared/ui/lib/money-format";
import type { CatalogFormatView } from "../../application/customer-catalog";
import { UNIT_SHORT } from "../labels";

/**
 * Formats with the customer's own prices, shown net or VAT-inclusive first as
 * the company chooses (ADR-0019 §4), with the other figure as reference.
 */
export interface CatalogFormatListProps {
  readonly formats: readonly CatalogFormatView[];
  readonly vatRateBp: number;
  readonly priceDisplay: PriceDisplay;
  /** Per-format control (e.g. add to cart), supplied by the route so catalog does not depend on ordering. */
  readonly renderAction?: (format: CatalogFormatView) => ReactNode;
}

export function CatalogFormatList({ formats, vatRateBp, priceDisplay, renderAction }: CatalogFormatListProps) {
  return (
    <ul className="divide-y rounded-lg border" aria-label="Formatos y precios">
      {formats.map((format) => (
        <li key={format.id} className="grid gap-1 p-3 sm:grid-cols-[1fr_auto] sm:items-center" data-testid="catalog-format">
          <div>
            <p className="font-medium">
              {format.name}
              {!format.orderable ? (
                <Badge variant="secondary" className="ml-2">
                  No disponible
                </Badge>
              ) : null}
            </p>
            <p className="text-muted-foreground text-xs">
              Mínimo {formatQuantity(format.minimum)} {UNIT_SHORT[format.unit]} · de {formatQuantity(format.step)} en{" "}
              {formatQuantity(format.step)} {UNIT_SHORT[format.unit]}
              {format.nominalWeightMilli !== null ? (
                <span data-testid="nominal-weight">
                  {" "}
                  · ≈ {formatQuantity(Quantity.fromMilli(format.nominalWeightMilli).toDecimalString())} kg/{UNIT_SHORT[format.unit]}
                </span>
              ) : null}
            </p>
            {format.nominalWeightMilli !== null ? (
              <p className="text-muted-foreground text-xs">Peso aproximado: el peso real se indica en el albarán.</p>
            ) : null}
          </div>
          <div className="sm:text-right">
            <UnitPrice net={format.netPrice} gross={format.grossPrice} vatRateBp={vatRateBp} unit={UNIT_SHORT[format.unit]} display={priceDisplay} />
          </div>
          {renderAction && format.orderable ? <div className="sm:col-span-2">{renderAction(format)}</div> : null}
        </li>
      ))}
    </ul>
  );
}
