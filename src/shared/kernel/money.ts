import { formatScaledInteger, parseScaledInteger } from "./decimal-string";
import { validationError, type AppError } from "./errors";
import type { Quantity } from "./quantity";
import { QUANTITY_SCALE } from "./quantity";
import { err, ok, type Result } from "./result";
import { divideRoundHalfUp } from "./rounding";

const BASIS_POINTS_PER_UNIT = 10_000n;

/**
 * An amount of euros stored as an integer number of cents (bigint).
 *
 * The MVP operates in a single currency (EUR); the currency is a documented
 * constant rather than a field to avoid premature multi-currency support.
 * See ADR-0007 for representation and rounding rules.
 */
export class Money {
  static readonly CURRENCY = "EUR";

  private constructor(readonly cents: bigint) {}

  static fromCents(cents: bigint | number): Money {
    if (typeof cents === "number" && !Number.isSafeInteger(cents)) {
      throw new RangeError(`Money must be an integer number of cents, got ${cents}`);
    }
    return new Money(BigInt(cents));
  }

  static zero(): Money {
    return new Money(0n);
  }

  /** Parses "12", "12.3", "12.34" or "12,34" (euros) exactly. */
  static parse(input: string): Result<Money, AppError> {
    const parsed = parseScaledInteger(input, 2, { allowNegative: true });
    if (!parsed.ok) {
      return err(validationError("INVALID_MONEY_FORMAT", "Amount must be a decimal number with at most 2 decimals"));
    }
    return ok(new Money(parsed.value));
  }

  static sum(amounts: readonly Money[]): Money {
    return amounts.reduce((total, amount) => total.add(amount), Money.zero());
  }

  add(other: Money): Money {
    return new Money(this.cents + other.cents);
  }

  subtract(other: Money): Money {
    return new Money(this.cents - other.cents);
  }

  /** Unit price x quantity, rounded half up to the cent. */
  multiplyByQuantity(quantity: Quantity): Money {
    return new Money(divideRoundHalfUp(this.cents * BigInt(quantity.milli), BigInt(QUANTITY_SCALE)));
  }

  /** Applies a rate in basis points (1000 = 10%), rounded half up to the cent. */
  applyRate(basisPoints: number): Money {
    if (!Number.isSafeInteger(basisPoints)) {
      throw new RangeError(`Rate must be an integer number of basis points, got ${basisPoints}`);
    }
    return new Money(divideRoundHalfUp(this.cents * BigInt(basisPoints), BASIS_POINTS_PER_UNIT));
  }

  isZero(): boolean {
    return this.cents === 0n;
  }

  isNegative(): boolean {
    return this.cents < 0n;
  }

  equals(other: Money): boolean {
    return this.cents === other.cents;
  }

  compareTo(other: Money): -1 | 0 | 1 {
    return this.cents === other.cents ? 0 : this.cents < other.cents ? -1 : 1;
  }

  /** Locale-neutral exact representation ("12.34"). UI formatting lives in presentation. */
  toDecimalString(): string {
    return formatScaledInteger(this.cents, 2, 2);
  }
}
