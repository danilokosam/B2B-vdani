import { Quantity } from "@/shared/kernel/quantity";
import { formatQuantity } from "@/shared/ui/lib/money-format";
import type { ProductFormat } from "../../domain/product-format";
import { UNIT_SHORT } from "../labels";

export interface FormatSummary {
  readonly minimum: string;
  readonly step: string;
  /** Approximate weight of one unit, for formats sold by the piece. */
  readonly weight: string | null;
}

const quantity = (milli: number) => formatQuantity(Quantity.fromMilli(milli).toDecimalString());

/** How a format is ordered, in the words the customer sees in the catalogue. */
export function formatSummary(format: Pick<ProductFormat, "unit" | "minimumMilli" | "stepMilli" | "nominalWeightMilli">): FormatSummary {
  const unit = UNIT_SHORT[format.unit];
  return {
    minimum: `Mínimo ${quantity(format.minimumMilli)} ${unit}`,
    step: `De ${quantity(format.stepMilli)} en ${quantity(format.stepMilli)} ${unit}`,
    weight: format.nominalWeightMilli === null ? null : `≈ ${quantity(format.nominalWeightMilli)} kg por ${unit}`,
  };
}
