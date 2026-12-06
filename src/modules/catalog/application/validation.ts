import { validationError, type AppError } from "@/shared/kernel/errors";
import { parseInput, type SafeParser } from "@/shared/kernel/parse-input";
import { err, ok, type Result } from "@/shared/kernel/result";
import { normalizeSku } from "../domain/product";
import { buildFormatRule, parseNominalWeight } from "../domain/product-format";
import { productSchema, formatSchema, uuidSchema } from "./inputs";
import type { FormatData, ProductData } from "./ports";

const invalidInput = (fields: Record<string, string>) => err(validationError("INVALID_INPUT", "Input validation failed", fields));

const fieldsOf = (error: AppError): Record<string, string> =>
  error.code === "INVALID_INPUT" && error.details
    ? Object.fromEntries(Object.entries(error.details).map(([k, v]) => [k, String(v)]))
    : {};

/** Schema validation plus domain SKU rules, reported together as field errors. */
export function parseProductData(input: unknown): Result<ProductData, AppError> {
  const parsed = parseInput(productSchema, input);
  const fields = parsed.ok ? {} : fieldsOf(parsed.error);
  const rawSku = typeof input === "object" && input && "sku" in input ? (input as { sku: unknown }).sku : undefined;
  const sku = typeof rawSku === "string" && rawSku.trim() !== "" ? normalizeSku(rawSku) : null;
  if (sku && !sku.ok) fields.sku ??= sku.error.code.toLowerCase();

  if (!parsed.ok || !sku?.ok) return invalidInput(Object.keys(fields).length > 0 ? fields : { sku: "required" });
  return ok({ ...parsed.value, sku: sku.value });
}

/** Schema validation plus the quantity rule (ADR-0008); rule errors point at their field. */
export function parseFormatData(input: unknown): Result<FormatData, AppError> {
  const parsed = parseInput(formatSchema, input);
  if (!parsed.ok) return parsed;
  const { name, unit, decimals, minimum, step, nominalWeight, isAvailable, sortOrder } = parsed.value;
  const rule = buildFormatRule({ unit, decimals, minimum, step });
  const weight = parseNominalWeight(unit, nominalWeight);
  const fields: Record<string, string> = {};
  if (!rule.ok) fields[String(rule.error.details?.field ?? "minimum")] = rule.error.code.toLowerCase();
  if (!weight.ok) fields.nominalWeight = weight.error.code.toLowerCase();
  if (!rule.ok || !weight.ok) return invalidInput(fields);
  return ok({ ...rule.value, name, isAvailable, sortOrder, nominalWeightMilli: weight.value });
}

/** Malformed ids are treated as unknown ids (no information leak, same response). */
export function isUuid(value: string): boolean {
  return (uuidSchema as SafeParser<string>).safeParse(value).success;
}
