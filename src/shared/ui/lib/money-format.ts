import type { Money } from "@/shared/kernel/money";

/** Groups the integer digits with dots (Spanish convention), from an exact decimal string. */
function spanishDecimal(decimal: string): string {
  const negative = decimal.startsWith("-");
  const [integerPart = "0", fraction] = (negative ? decimal.slice(1) : decimal).split(".");
  const grouped = integerPart.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${negative ? "-" : ""}${grouped}${fraction ? `,${fraction}` : ""}`;
}

/** "1.234,50 €" — built from cents, never through a float. */
export const formatEuros = (money: Money): string => `${spanishDecimal(money.toDecimalString())} €`;

/** Value for a price input field ("12,50"), or empty when there is no price. */
export const toPriceInput = (money: Money | null): string => (money ? money.toDecimalString().replace(".", ",") : "");

/** 1000 bp → "10 %", 550 bp → "5,5 %". */
export function formatPercentFromBasisPoints(basisPoints: number): string {
  const whole = Math.trunc(basisPoints / 100);
  const fraction = String(basisPoints % 100).padStart(2, "0").replace(/0+$/, "");
  return `${whole}${fraction ? `,${fraction}` : ""} %`;
}

/** Exact quantity decimal string ("0.25") in Spanish notation ("0,25"). */
export const formatQuantity = (decimal: string): string => spanishDecimal(decimal);
