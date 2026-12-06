import { Quantity } from "@/shared/kernel/quantity";
import type { MeasurementUnit } from "@/shared/kernel/quantity-rule";
import { formatQuantity } from "@/shared/ui/lib/money-format";
import type { ConsolidationView } from "../../application/administration";

const HEADER = ["Fecha de entrega", "Referencia", "Producto", "Formato", "Unidad", "Cantidad total", "Pedidos", "Detalle"];

/**
 * Text starting with these characters runs as a formula in spreadsheet apps
 * (CSV injection); a leading apostrophe makes it plain text.
 */
const FORMULA_START = /^[=+\-@\t\r]/;

function cell(value: string): string {
  const safe = FORMULA_START.test(value) ? `'${value}` : value;
  return /[;"\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

/** Plain quantity without grouping dots, so spreadsheets read it as a number ("1250,5"). */
const amount = (milli: number) => formatQuantity(Quantity.fromMilli(milli).toDecimalString()).replace(/\./g, "");

/**
 * The preparation sheet as a CSV for Spanish spreadsheet apps: UTF-8 BOM,
 * semicolon separator, decimal comma, CRLF line ends. One row per format.
 */
export function consolidationCsv(view: ConsolidationView, unitShort: Readonly<Record<MeasurementUnit, string>>): string {
  const date = view.date.toString();
  const rows = view.lines.map((line) => [
    date,
    line.sku,
    line.productName,
    line.formatName,
    unitShort[line.unit],
    amount(line.totalMilli),
    String(line.orderCount),
    line.orders.map((order) => `${order.orderNumber} ${order.customerBusinessName}: ${amount(order.quantityMilli)}`).join(" · "),
  ]);
  return `﻿${[HEADER, ...rows].map((row) => row.map(cell).join(";")).join("\r\n")}\r\n`;
}
