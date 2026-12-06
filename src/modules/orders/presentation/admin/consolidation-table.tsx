import type { MeasurementUnit } from "@/shared/kernel/quantity-rule";
import { Quantity } from "@/shared/kernel/quantity";
import { formatQuantity } from "@/shared/ui/lib/money-format";
import type { ConsolidatedFormat } from "../../domain/consolidation";
import { ORDER_STATUS_LABELS } from "../labels";

const quantity = (milli: number) => formatQuantity(Quantity.fromMilli(milli).toDecimalString());

/** What to prepare, per product format (never summed across formats, ADR-0008), with the orders behind each total. */
export function ConsolidationTable({
  lines,
  unitShort,
}: {
  readonly lines: readonly ConsolidatedFormat[];
  readonly unitShort: Readonly<Record<MeasurementUnit, string>>;
}) {
  if (lines.length === 0) {
    return <p className="text-muted-foreground rounded-lg border border-dashed p-6 text-center text-sm">No hay nada que preparar para este día.</p>;
  }
  return (
    <ul className="divide-y rounded-lg border" aria-label="Preparación por formato">
      {lines.map((line) => (
        <li key={line.formatId} className="grid gap-2 p-3" data-testid="consolidation-line">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="font-medium">
              {line.productName} · {line.formatName} <span className="text-muted-foreground text-xs">Ref. {line.sku}</span>
            </p>
            <p className="text-lg font-semibold" data-testid="consolidation-total">
              {quantity(line.totalMilli)} {unitShort[line.unit]}
            </p>
          </div>
          <details>
            <summary className="text-muted-foreground cursor-pointer text-xs">
              {line.orderCount === 1 ? "1 pedido" : `${line.orderCount} pedidos`}
            </summary>
            <ul className="mt-1 grid gap-0.5 text-sm">
              {line.orders.map((order) => (
                <li key={order.orderId} className="flex flex-wrap justify-between gap-2">
                  <span>
                    {order.orderNumber} · {order.customerBusinessName} <span className="text-muted-foreground text-xs">({ORDER_STATUS_LABELS[order.status]})</span>
                  </span>
                  <span>
                    {quantity(order.quantityMilli)} {unitShort[line.unit]}
                  </span>
                </li>
              ))}
            </ul>
          </details>
        </li>
      ))}
    </ul>
  );
}
