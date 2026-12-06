import type { MeasurementUnit } from "@/shared/kernel/quantity-rule";
import type { OrderStatus } from "./order-status";

/**
 * Statuses whose goods still have to be prepared (ADR-0010). CANCELLED,
 * IN_DELIVERY and DELIVERED are never included.
 */
export function preparationStatuses(includePending: boolean): OrderStatus[] {
  const prepared: OrderStatus[] = ["CONFIRMED", "PREPARING", "READY_FOR_DELIVERY"];
  return includePending ? ["PENDING", ...prepared] : prepared;
}

/** One order line as read for consolidation (snapshot data, ADR-0009). */
export interface ConsolidationRow {
  readonly orderId: string;
  readonly orderNumber: string;
  readonly customerBusinessName: string;
  readonly status: OrderStatus;
  readonly formatId: string;
  readonly productName: string;
  readonly sku: string;
  readonly formatName: string;
  readonly unit: MeasurementUnit;
  readonly decimals: number;
  readonly quantityMilli: number;
}

export interface ConsolidatedOrder {
  readonly orderId: string;
  readonly orderNumber: string;
  readonly customerBusinessName: string;
  readonly status: OrderStatus;
  readonly quantityMilli: number;
}

export interface ConsolidatedFormat {
  readonly formatId: string;
  readonly productName: string;
  readonly sku: string;
  readonly formatName: string;
  readonly unit: MeasurementUnit;
  readonly decimals: number;
  readonly totalMilli: number;
  readonly orderCount: number;
  readonly orders: readonly ConsolidatedOrder[];
}

const collator = new Intl.Collator("es", { sensitivity: "base", numeric: true });

/**
 * Totals per product format (ADR-0008: never across formats or units), in
 * integer thousandths, with the contributing orders for drill-down. Names come
 * from the first row of each format.
 */
export function consolidate(rows: readonly ConsolidationRow[]): ConsolidatedFormat[] {
  const groups = new Map<string, { first: ConsolidationRow; orders: Map<string, ConsolidatedOrder> }>();
  for (const row of rows) {
    const group = groups.get(row.formatId) ?? { first: row, orders: new Map<string, ConsolidatedOrder>() };
    groups.set(row.formatId, group);
    const existing = group.orders.get(row.orderId);
    group.orders.set(row.orderId, {
      orderId: row.orderId,
      orderNumber: row.orderNumber,
      customerBusinessName: row.customerBusinessName,
      status: row.status,
      quantityMilli: (existing?.quantityMilli ?? 0) + row.quantityMilli,
    });
  }
  return [...groups.values()]
    .map(({ first, orders }) => {
      const list = [...orders.values()].sort((a, b) => collator.compare(a.orderNumber, b.orderNumber));
      return {
        formatId: first.formatId,
        productName: first.productName,
        sku: first.sku,
        formatName: first.formatName,
        unit: first.unit,
        decimals: first.decimals,
        totalMilli: list.reduce((sum, order) => sum + order.quantityMilli, 0),
        orderCount: list.length,
        orders: list,
      };
    })
    .sort((a, b) => collator.compare(a.productName, b.productName) || collator.compare(a.formatName, b.formatName));
}
