import { businessRuleError, type AppError } from "@/shared/kernel/errors";
import { Quantity, QUANTITY_MAX_DECIMALS } from "@/shared/kernel/quantity";
import { createQuantityRule, type MeasurementUnit, type QuantityRuleProps } from "@/shared/kernel/quantity-rule";
import { err, ok, type Result } from "@/shared/kernel/result";

export type FormatRuleField = "decimals" | "minimum" | "step";

const RULE_ERROR_FIELDS: Readonly<Record<string, FormatRuleField>> = {
  INVALID_QUANTITY_DECIMALS: "decimals",
  INVALID_QUANTITY_STEP: "step",
  INVALID_QUANTITY_MINIMUM: "minimum",
};

const onField = (error: AppError, field: FormatRuleField): Result<never, AppError> =>
  err({ ...error, details: { ...error.details, field } });

/**
 * A sellable presentation of a product ("Paquete 5 unidades", "Kilo"). Each
 * format has its own quantity rule; quantities of different formats are never
 * added together (ADR-0008).
 */
export interface ProductFormat {
  readonly id: string;
  readonly productId: string;
  readonly name: string;
  readonly unit: MeasurementUnit;
  readonly decimals: number;
  readonly minimumMilli: number;
  readonly stepMilli: number;
  readonly isAvailable: boolean;
  readonly sortOrder: number;
  /** Optional nominal weight in kg (thousandths) for countable units (ADR-0019 §2). */
  readonly nominalWeightMilli: number | null;
  readonly archivedAt: Date | null;
}

export interface FormatRuleInput {
  readonly unit: MeasurementUnit;
  readonly decimals: number;
  /** Decimal strings as typed by the admin ("0,5"). */
  readonly minimum: string;
  readonly step: string;
}

/**
 * Parses and validates a format's quantity rule from user input (exact, no
 * floats). Errors carry `details.field` so forms can mark the right input.
 */
export function buildFormatRule(input: FormatRuleInput): Result<QuantityRuleProps, AppError> {
  const decimals = Math.min(Math.max(input.decimals, 0), QUANTITY_MAX_DECIMALS);
  const minimum = Quantity.parse(input.minimum.trim(), decimals);
  if (!minimum.ok) return onField(minimum.error, "minimum");
  const step = Quantity.parse(input.step.trim(), decimals);
  if (!step.ok) return onField(step.error, "step");

  const props: QuantityRuleProps = {
    unit: input.unit,
    decimals: input.decimals,
    minimumMilli: minimum.value.milli,
    stepMilli: step.value.milli,
  };
  const rule = createQuantityRule(props);
  if (rule.ok) return ok(props);
  return onField(rule.error, RULE_ERROR_FIELDS[rule.error.code] ?? "minimum");
}

export function archiveFormat(format: ProductFormat, at: Date): Result<ProductFormat, AppError> {
  if (format.archivedAt) return err(businessRuleError("FORMAT_ALREADY_ARCHIVED", "Format is already archived"));
  return ok({ ...format, archivedAt: at });
}

export function restoreFormat(format: ProductFormat): Result<ProductFormat, AppError> {
  if (!format.archivedAt) return err(businessRuleError("FORMAT_NOT_ARCHIVED", "Format is not archived"));
  return ok({ ...format, archivedAt: null });
}

/** Maximum nominal weight: 1,000 kg (in thousandths). */
export const MAX_NOMINAL_WEIGHT_MILLI = 1_000_000;

const NOMINAL_WEIGHT_UNITS: ReadonlySet<MeasurementUnit> = new Set(["UNIT", "PACKAGE", "BOX"]);

/**
 * Parses an optional nominal weight in kg ("0,5"). Only countable units can
 * have one: for kilogram formats the quantity already is the weight.
 */
export function parseNominalWeight(unit: MeasurementUnit, raw: string | null | undefined): Result<number | null, AppError> {
  const text = (raw ?? "").trim();
  if (text === "") return ok(null);
  if (!NOMINAL_WEIGHT_UNITS.has(unit)) {
    return err(businessRuleError("NOMINAL_WEIGHT_NOT_ALLOWED", "Only unit, package and box formats have a nominal weight"));
  }
  const weight = Quantity.parse(text, QUANTITY_MAX_DECIMALS);
  if (!weight.ok || weight.value.milli <= 0 || weight.value.milli > MAX_NOMINAL_WEIGHT_MILLI) {
    return err(businessRuleError("INVALID_NOMINAL_WEIGHT", "Nominal weight must be above 0 and at most 1000 kg, with up to 3 decimals"));
  }
  return ok(weight.value.milli);
}

export type SaleType = "BY_WEIGHT" | "NOMINAL_WEIGHT" | "FIXED_UNITS";

/** Derived, never stored, so it cannot contradict the unit (ADR-0019 §2). */
export function saleTypeOf(format: { readonly unit: MeasurementUnit; readonly nominalWeightMilli: number | null }): SaleType {
  if (format.unit === "KILOGRAM") return "BY_WEIGHT";
  return format.nominalWeightMilli !== null ? "NOMINAL_WEIGHT" : "FIXED_UNITS";
}
