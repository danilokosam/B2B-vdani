import { businessRuleError, validationError, type AppError } from "@/shared/kernel/errors";
import { err, ok, type Result } from "@/shared/kernel/result";

/** Spanish VAT rates offered in the admin UI (basis points). The domain accepts any 0–10000. */
export const VAT_RATE_OPTIONS_BP = [0, 400, 1000, 2100] as const;

/** A product sold to customers in one or more formats (see ProductFormat). */
export interface Product {
  readonly id: string;
  readonly sku: string;
  readonly name: string;
  readonly description: string | null;
  /** VAT rate in basis points; orders snapshot it (ADR-0007, ADR-0009). */
  readonly vatRateBp: number;
  readonly isAvailable: boolean;
  /** Archived products stay for history but are hidden from customers. */
  readonly archivedAt: Date | null;
  readonly createdAt: Date;
}

const SKU_PATTERN = /^[A-Z0-9][A-Z0-9._-]{0,39}$/;

/** SKUs are compared case-insensitively, so they are stored uppercase. */
export function normalizeSku(input: string): Result<string, AppError> {
  const sku = input.trim().toUpperCase();
  return SKU_PATTERN.test(sku)
    ? ok(sku)
    : err(validationError("INVALID_SKU", "SKU must be 1–40 letters, digits, '.', '-' or '_'"));
}

export function archiveProduct(product: Product, at: Date): Result<Product, AppError> {
  if (product.archivedAt) return err(businessRuleError("PRODUCT_ALREADY_ARCHIVED", "Product is already archived"));
  return ok({ ...product, archivedAt: at });
}

export function restoreProduct(product: Product): Result<Product, AppError> {
  if (!product.archivedAt) return err(businessRuleError("PRODUCT_NOT_ARCHIVED", "Product is not archived"));
  return ok({ ...product, archivedAt: null });
}
