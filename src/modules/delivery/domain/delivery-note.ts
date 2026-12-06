import { businessRuleError, validationError, type AppError } from "@/shared/kernel/errors";
import type { Money } from "@/shared/kernel/money";
import { Quantity, QUANTITY_MAX_DECIMALS } from "@/shared/kernel/quantity";
import type { MeasurementUnit } from "@/shared/kernel/quantity-rule";
import { err, ok, type Result } from "@/shared/kernel/result";

export const DELIVERY_NOTE_STATUSES = ["DRAFT", "ISSUED", "VOIDED"] as const;
export type DeliveryNoteStatus = (typeof DELIVERY_NOTE_STATUSES)[number];

/** Same ceiling as a cart line (99,999 units), for delivered quantities and actual weights. */
export const MAX_DELIVERED_MILLI = 99_999_000;

/** Order statuses in which goods are being or have been prepared (ADR-0020). */
const NOTE_ORDER_STATUSES: ReadonlySet<string> = new Set(["PREPARING", "READY_FOR_DELIVERY", "IN_DELIVERY", "DELIVERED"]);

export const canHaveDeliveryNote = (orderStatus: string): boolean => NOTE_ORDER_STATUSES.has(orderStatus);

export const formatDeliveryNoteNumber = (year: number, sequence: number): string => `ALB-${year}-${String(sequence).padStart(6, "0")}`;

/** An order line as copied into a delivery note (its checkout snapshot, ADR-0009). */
export interface DeliveryNoteSource {
  readonly orderItemId: string;
  readonly productName: string;
  readonly sku: string;
  readonly formatName: string;
  readonly unit: MeasurementUnit;
  readonly decimals: number;
  readonly nominalWeightMilli: number | null;
  readonly quantityMilli: number;
  readonly unitPrice: Money;
  readonly vatRateBp: number;
}

/**
 * Requested quantity, delivered quantity and actual weight are independent
 * facts (ADR-0019 §2). The price is the checkout price and is stored even on
 * non-valued notes.
 */
export interface DeliveryNoteLine {
  readonly id: string;
  readonly orderItemId: string;
  readonly position: number;
  readonly productName: string;
  readonly sku: string;
  readonly formatName: string;
  readonly unit: MeasurementUnit;
  readonly decimals: number;
  readonly nominalWeightMilli: number | null;
  readonly requestedMilli: number;
  readonly deliveredMilli: number;
  readonly actualWeightMilli: number | null;
  readonly unitPrice: Money;
  readonly vatRateBp: number;
}

export type NewDeliveryNoteLine = Omit<DeliveryNoteLine, "id">;

/** The delivered quantity starts equal to the requested one; the admin corrects it. */
export function draftLinesFrom(items: readonly DeliveryNoteSource[]): NewDeliveryNoteLine[] {
  return items.map((item, index) => ({
    orderItemId: item.orderItemId,
    position: index + 1,
    productName: item.productName,
    sku: item.sku,
    formatName: item.formatName,
    unit: item.unit,
    decimals: item.decimals,
    nominalWeightMilli: item.nominalWeightMilli,
    requestedMilli: item.quantityMilli,
    deliveredMilli: item.quantityMilli,
    actualWeightMilli: null,
    unitPrice: item.unitPrice,
    vatRateBp: item.vatRateBp,
  }));
}

const tooLarge = () => err(validationError("QUANTITY_TOO_LARGE", "Quantity is too large"));

/**
 * Records what was delivered on a line. The delivered quantity is a measured
 * fact: it must use the format's decimals but not its minimum or increment.
 * The actual weight (kg, up to 3 decimals) only applies to formats with a
 * nominal weight and only when something was delivered.
 */
export function recordDelivery<L extends Omit<DeliveryNoteLine, "id">>(
  line: L,
  input: { readonly delivered: string; readonly actualWeight: string },
): Result<L, AppError> {
  const delivered = Quantity.parse(input.delivered.trim(), line.decimals);
  if (!delivered.ok) return delivered;
  if (delivered.value.milli > MAX_DELIVERED_MILLI) return tooLarge();

  const weightText = input.actualWeight.trim();
  if (weightText === "") return ok({ ...line, deliveredMilli: delivered.value.milli, actualWeightMilli: null });
  if (line.nominalWeightMilli === null || delivered.value.milli === 0) {
    return err(businessRuleError("ACTUAL_WEIGHT_NOT_ALLOWED", "Actual weight applies to delivered formats with a nominal weight"));
  }
  const weight = Quantity.parse(weightText, QUANTITY_MAX_DECIMALS);
  if (!weight.ok || weight.value.milli <= 0 || weight.value.milli > MAX_DELIVERED_MILLI) {
    return err(validationError("INVALID_ACTUAL_WEIGHT", "Actual weight must be above 0 kg, with up to 3 decimals"));
  }
  return ok({ ...line, deliveredMilli: delivered.value.milli, actualWeightMilli: weight.value.milli });
}

export function checkDraft(note: { readonly status: DeliveryNoteStatus }): Result<void, AppError> {
  return note.status === "DRAFT" ? ok(undefined) : err(businessRuleError("DELIVERY_NOTE_NOT_DRAFT", "Only draft delivery notes can be changed"));
}

/** Issued notes are corrected by voiding them (with a reason) and issuing a new one. */
export function checkVoidable(note: { readonly status: DeliveryNoteStatus }, reason: string | null): Result<void, AppError> {
  if (note.status !== "ISSUED") return err(businessRuleError("DELIVERY_NOTE_NOT_ISSUED", "Only issued delivery notes can be voided"));
  if (!reason?.trim()) return err(validationError("VOID_REASON_REQUIRED", "A reason is required to void a delivery note"));
  return ok(undefined);
}
