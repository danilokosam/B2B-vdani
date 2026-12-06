import type { DeliveryNoteLine } from "../../domain/delivery-note";

/** What the draft form needs of a line: plain data only (it crosses to the browser; prices stay on the server). */
export type DraftLine = Pick<
  DeliveryNoteLine,
  "id" | "productName" | "sku" | "formatName" | "unit" | "nominalWeightMilli" | "requestedMilli" | "deliveredMilli" | "actualWeightMilli"
>;

export const toDraftLine = (line: DeliveryNoteLine): DraftLine => ({
  id: line.id,
  productName: line.productName,
  sku: line.sku,
  formatName: line.formatName,
  unit: line.unit,
  nominalWeightMilli: line.nominalWeightMilli,
  requestedMilli: line.requestedMilli,
  deliveredMilli: line.deliveredMilli,
  actualWeightMilli: line.actualWeightMilli,
});
