import { formatScaledInteger, parseScaledInteger } from "./decimal-string";
import { validationError, type AppError } from "./errors";
import { err, ok, type Result } from "./result";

/** Number of stored subdivisions per whole unit (thousandths). See ADR-0008. */
export const QUANTITY_SCALE = 1000;
export const QUANTITY_MAX_DECIMALS = 3;

/**
 * A non-negative amount of a product format, stored as an integer number of
 * thousandths of the format's measurement unit (2.5 kg -> 2500). Never a float.
 */
export class Quantity {
  private constructor(readonly milli: number) {}

  static readonly ZERO = new Quantity(0);

  static fromMilli(milli: number): Quantity {
    if (!Number.isSafeInteger(milli) || milli < 0) {
      throw new RangeError(`Quantity must be a non-negative integer number of thousandths, got ${milli}`);
    }
    return new Quantity(milli);
  }

  /** Parses user input such as "5", "5.15" or "5,15", allowing at most `maxDecimals` decimals. */
  static parse(input: string, maxDecimals: number): Result<Quantity, AppError> {
    const parsed = parseScaledInteger(input, QUANTITY_MAX_DECIMALS, { allowNegative: false });
    if (!parsed.ok && parsed.reason === "format") {
      return err(validationError("INVALID_QUANTITY_FORMAT", "Quantity is not a valid decimal number"));
    }
    const quantity = parsed.ok ? Quantity.fromMilli(Number(parsed.value)) : undefined;
    if (!quantity || !quantity.hasAtMostDecimals(maxDecimals)) {
      return err(
        validationError("QUANTITY_PRECISION_EXCEEDED", `Quantity allows at most ${maxDecimals} decimals`, {
          maxDecimals,
        }),
      );
    }
    return ok(quantity);
  }

  hasAtMostDecimals(decimals: number): boolean {
    return this.milli % 10 ** (QUANTITY_MAX_DECIMALS - decimals) === 0;
  }

  add(other: Quantity): Quantity {
    return Quantity.fromMilli(this.milli + other.milli);
  }

  compareTo(other: Quantity): -1 | 0 | 1 {
    return this.milli === other.milli ? 0 : this.milli < other.milli ? -1 : 1;
  }

  equals(other: Quantity): boolean {
    return this.milli === other.milli;
  }

  isZero(): boolean {
    return this.milli === 0;
  }

  /** Exact decimal representation, trimming trailing zeros beyond `minFractionDigits`. */
  toDecimalString(minFractionDigits = 0): string {
    return formatScaledInteger(BigInt(this.milli), QUANTITY_MAX_DECIMALS, minFractionDigits);
  }
}
