import { validationError, type AppError } from "./errors";
import { Quantity, QUANTITY_MAX_DECIMALS } from "./quantity";
import { err, ok, type Result } from "./result";

/**
 * Units a product format can be measured in. Format *names* ("Caja de 6
 * paquetes", "Bandeja 500 g") are free text on the format itself; the unit is
 * what decides which quantities can ever be added together. See ADR-0008.
 */
export const MEASUREMENT_UNITS = ["UNIT", "PACKAGE", "BOX", "KILOGRAM", "LITER"] as const;
export type MeasurementUnit = (typeof MEASUREMENT_UNITS)[number];

export interface QuantityRuleProps {
  readonly unit: MeasurementUnit;
  /** Decimals a customer may enter: 0 for countable formats, up to 3 for weight. */
  readonly decimals: number;
  readonly minimumMilli: number;
  readonly stepMilli: number;
}

/** Ordering constraints that each product format defines for itself. */
export interface QuantityRule {
  readonly unit: MeasurementUnit;
  readonly decimals: number;
  readonly minimum: Quantity;
  readonly step: Quantity;
}

const isMeasurementUnit = (value: string): value is MeasurementUnit =>
  (MEASUREMENT_UNITS as readonly string[]).includes(value);

export function createQuantityRule(props: QuantityRuleProps): Result<QuantityRule, AppError> {
  if (!isMeasurementUnit(props.unit)) {
    return err(validationError("INVALID_MEASUREMENT_UNIT", `Unknown measurement unit "${props.unit}"`));
  }
  if (!Number.isInteger(props.decimals) || props.decimals < 0 || props.decimals > QUANTITY_MAX_DECIMALS) {
    return err(validationError("INVALID_QUANTITY_DECIMALS", `Decimals must be between 0 and ${QUANTITY_MAX_DECIMALS}`));
  }
  if (!Number.isSafeInteger(props.stepMilli) || props.stepMilli <= 0) {
    return err(validationError("INVALID_QUANTITY_STEP", "Increment must be a positive quantity"));
  }
  const step = Quantity.fromMilli(props.stepMilli);
  if (!step.hasAtMostDecimals(props.decimals)) {
    return err(validationError("INVALID_QUANTITY_STEP", "Increment is not representable with the allowed decimals"));
  }
  if (!Number.isSafeInteger(props.minimumMilli) || props.minimumMilli <= 0 || props.minimumMilli % props.stepMilli !== 0) {
    return err(validationError("INVALID_QUANTITY_MINIMUM", "Minimum must be a positive multiple of the increment"));
  }
  return ok({ unit: props.unit, decimals: props.decimals, minimum: Quantity.fromMilli(props.minimumMilli), step });
}

/** Checks a requested quantity against its format's rule. Precision is checked first for clearer messages. */
export function validateQuantity(rule: QuantityRule, quantity: Quantity): Result<Quantity, AppError> {
  if (!quantity.hasAtMostDecimals(rule.decimals)) {
    return err(
      validationError("QUANTITY_PRECISION_EXCEEDED", `Quantity allows at most ${rule.decimals} decimals`, {
        maxDecimals: rule.decimals,
      }),
    );
  }
  if (quantity.compareTo(rule.minimum) < 0) {
    return err(
      validationError("QUANTITY_BELOW_MINIMUM", "Quantity is below the minimum for this format", {
        minimum: rule.minimum.toDecimalString(),
      }),
    );
  }
  if (quantity.milli % rule.step.milli !== 0) {
    return err(
      validationError("QUANTITY_STEP_MISMATCH", "Quantity must be a multiple of the format increment", {
        step: rule.step.toDecimalString(),
      }),
    );
  }
  return ok(quantity);
}
