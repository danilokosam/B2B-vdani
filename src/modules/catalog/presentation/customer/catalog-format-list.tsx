import { Badge } from "@/shared/ui/components/badge";
import { formatEuros, formatPercentFromBasisPoints, formatQuantity } from "@/shared/ui/lib/money-format";
import type { CatalogFormatView } from "../../application/customer-catalog";
import { UNIT_SHORT } from "../labels";

/**
 * Formats with the customer's own prices. Net price first (B2B convention,
 * provisional until open question 1 is answered), VAT-inclusive as reference.
 */
export function CatalogFormatList({ formats, vatRateBp }: { readonly formats: readonly CatalogFormatView[]; readonly vatRateBp: number }) {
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
            </p>
          </div>
          <div className="sm:text-right">
            <p className="font-semibold" data-testid="net-price">
              {formatEuros(format.netPrice)} <span className="text-muted-foreground text-xs font-normal">/ {UNIT_SHORT[format.unit]} + IVA</span>
            </p>
            <p className="text-muted-foreground text-xs">
              {formatEuros(format.grossPrice)} con IVA ({formatPercentFromBasisPoints(vatRateBp)})
            </p>
          </div>
        </li>
      ))}
    </ul>
  );
}
