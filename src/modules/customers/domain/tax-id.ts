import { validationError, type AppError } from "@/shared/kernel/errors";
import { err, ok, type Result } from "@/shared/kernel/result";

/**
 * Spanish tax identification numbers:
 * - NIF (individuals): 8 digits + check letter.
 * - NIE (foreign residents): X/Y/Z + 7 digits + check letter.
 * - CIF (legal entities): organization letter + 7 digits + control character.
 */
export type TaxIdKind = "NIF" | "NIE" | "CIF";

export interface TaxId {
  readonly kind: TaxIdKind;
  /** Normalized form: uppercase, no spaces, dots or hyphens. */
  readonly value: string;
}

const NIF_LETTERS = "TRWAGMYFPDXBNJZSQVHLCKE";
const CIF_CONTROL_LETTERS = "JABCDEFGHI";
// Organization types whose control character must be a letter / a digit.
const CIF_LETTER_CONTROL = new Set(["K", "P", "Q", "S", "N", "W"]);
const CIF_DIGIT_CONTROL = new Set(["A", "B", "E", "H"]);

const NIF_PATTERN = /^(\d{8})([A-Z])$/;
const NIE_PATTERN = /^([XYZ])(\d{7})([A-Z])$/;
const CIF_PATTERN = /^([ABCDEFGHJKLMNPQRSUVW])(\d{7})([0-9A-J])$/;

const invalid = () => err(validationError("INVALID_TAX_ID", "Invalid Spanish tax id (NIF/NIE/CIF)"));

export function normalizeTaxId(input: string): string {
  return input.toUpperCase().replace(/[\s.-]/g, "");
}

const nifLetter = (digits: string): string => NIF_LETTERS[Number(digits) % 23] ?? "";

function isValidCif(orgLetter: string, digits: string, control: string): boolean {
  let sum = 0;
  for (let i = 0; i < digits.length; i += 1) {
    const digit = Number(digits[i]);
    if (i % 2 === 0) {
      // Odd positions (1st, 3rd...) are doubled and their digits added.
      const doubled = digit * 2;
      sum += Math.floor(doubled / 10) + (doubled % 10);
    } else {
      sum += digit;
    }
  }
  const controlDigit = (10 - (sum % 10)) % 10;
  const expectedDigit = String(controlDigit);
  const expectedLetter = CIF_CONTROL_LETTERS[controlDigit] ?? "";

  if (CIF_LETTER_CONTROL.has(orgLetter)) return control === expectedLetter;
  if (CIF_DIGIT_CONTROL.has(orgLetter)) return control === expectedDigit;
  return control === expectedDigit || control === expectedLetter;
}

export function parseSpanishTaxId(input: string): Result<TaxId, AppError> {
  const value = normalizeTaxId(input);

  const nif = NIF_PATTERN.exec(value);
  if (nif) return nifLetter(nif[1] ?? "") === nif[2] ? ok({ kind: "NIF", value }) : invalid();

  const nie = NIE_PATTERN.exec(value);
  if (nie) {
    const prefix = String("XYZ".indexOf(nie[1] ?? ""));
    return nifLetter(prefix + (nie[2] ?? "")) === nie[3] ? ok({ kind: "NIE", value }) : invalid();
  }

  const cif = CIF_PATTERN.exec(value);
  if (cif && isValidCif(cif[1] ?? "", cif[2] ?? "", cif[3] ?? "")) return ok({ kind: "CIF", value });

  return invalid();
}
