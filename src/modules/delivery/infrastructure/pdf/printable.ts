import type { Money } from "@/shared/kernel/money";
import { Quantity } from "@/shared/kernel/quantity";
import type { MeasurementUnit } from "@/shared/kernel/quantity-rule";
import type { DeliveryNoteDocument } from "../../application/ports";

/**
 * Everything a delivery-note PDF prints, as Spanish text (ADR-0012, ADR-0020).
 * Pure and computed only from the immutable note, so it is unit-tested
 * without rendering. Valued notes show unit price and VAT rate per line but
 * no amounts or totals (product owner, 2026-12-06).
 */
export interface PrintableDeliveryNote {
  readonly title: string;
  readonly number: string;
  readonly notice: string;
  readonly meta: readonly (readonly [string, string])[];
  readonly supplier: readonly string[];
  readonly customer: readonly string[];
  readonly delivery: readonly string[];
  readonly columns: readonly string[];
  readonly rows: readonly (readonly string[])[];
  readonly pricesNote: string | null;
  readonly observations: string | null;
  readonly legalText: string | null;
  readonly mercantileRegistry: string | null;
  readonly signature: string;
  readonly voided: { readonly label: string; readonly detail: string } | null;
}

// The infrastructure layer may not use the UI formatters, so the few Spanish
// number formats needed here are kept local.
const UNIT_SHORT: Readonly<Record<MeasurementUnit, string>> = { UNIT: "ud.", PACKAGE: "paq.", BOX: "caja", KILOGRAM: "kg", LITER: "l" };

function spanishDecimal(decimal: string): string {
  const [integerPart = "0", fraction] = decimal.split(".");
  return `${integerPart.replace(/\B(?=(\d{3})+(?!\d))/g, ".")}${fraction ? `,${fraction}` : ""}`;
}

const quantity = (milli: number, decimals: number, unit: MeasurementUnit) =>
  `${spanishDecimal(Quantity.fromMilli(milli).toDecimalString(decimals))} ${UNIT_SHORT[unit]}`;
const kilos = (milli: number) => `${spanishDecimal(Quantity.fromMilli(milli).toDecimalString())} kg`;
const euros = (money: Money) => `${spanishDecimal(money.toDecimalString())} €`;
function percent(basisPoints: number): string {
  const fraction = String(basisPoints % 100).padStart(2, "0").replace(/0+$/, "");
  return `${Math.trunc(basisPoints / 100)}${fraction ? `,${fraction}` : ""} %`;
}
const isoDate = (iso: string) => {
  const [year, month, day] = iso.slice(0, 10).split("-");
  return `${day}/${month}/${year}`;
};

export function toPrintable(document: DeliveryNoteDocument, timeZone: string): PrintableDeliveryNote {
  const dateIn = new Intl.DateTimeFormat("es-ES", { timeZone, day: "2-digit", month: "2-digit", year: "numeric" });
  const { snapshot } = document;
  const { supplier, customer, deliveryAddress: address } = snapshot;
  const present = (values: readonly (string | null)[]) => values.filter((value): value is string => Boolean(value));

  const columns = ["Ref.", "Producto", "Pedido", "Entregado", "Peso real", ...(document.valued ? ["Precio unit.", "IVA"] : [])];
  const rows = document.lines.map((line) => [
    line.sku,
    `${line.productName} · ${line.formatName}${line.nominalWeightMilli !== null ? ` (≈ ${kilos(line.nominalWeightMilli)}/${UNIT_SHORT[line.unit]})` : ""}`,
    quantity(line.requestedMilli, line.decimals, line.unit),
    quantity(line.deliveredMilli, line.decimals, line.unit),
    line.actualWeightMilli !== null ? kilos(line.actualWeightMilli) : "",
    ...(document.valued ? [euros(line.unitPrice), percent(line.vatRateBp)] : []),
  ]);

  return {
    title: "ALBARÁN",
    number: document.number,
    notice: "Albarán — no válido como factura",
    meta: [
      ["Fecha del albarán", dateIn.format(document.issuedAt)],
      ["Pedido", snapshot.orderNumber],
      ["Fecha del pedido", dateIn.format(new Date(snapshot.orderPlacedAt))],
      ["Fecha de entrega", isoDate(snapshot.deliveryDate)],
      ...(snapshot.routeName ? [["Ruta", snapshot.routeName] as const] : []),
    ],
    supplier: present([
      supplier.legalName,
      supplier.commercialName,
      `CIF/NIF: ${supplier.taxId}`,
      supplier.fiscalAddress.line,
      `${supplier.fiscalAddress.postalCode} ${supplier.fiscalAddress.city} (${supplier.fiscalAddress.province})`,
      supplier.phone ? `Tel.: ${supplier.phone}` : null,
      supplier.email,
      supplier.sanitaryRegistryNumber ? `RGSEAA: ${supplier.sanitaryRegistryNumber}` : null,
    ]),
    customer: [customer.businessName, `CIF/NIF: ${customer.taxId}`],
    delivery: present([address.addressLine, `${address.postalCode} ${address.city} (${address.province})`, address.instructions]),
    columns,
    rows,
    pricesNote: document.valued ? "Precios unitarios sin IVA. Este albarán no incluye importes ni totales." : null,
    observations: document.observations,
    legalText: supplier.legalText,
    mercantileRegistry: supplier.mercantileRegistry,
    signature: "Recibí conforme (nombre, DNI y firma)",
    voided: document.voided ? { label: "ANULADO", detail: `Anulado el ${dateIn.format(document.voided.at)}. Motivo: ${document.voided.reason}` } : null,
  };
}
