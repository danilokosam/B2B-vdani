import { z } from "zod";
import { MEASUREMENT_UNITS } from "@/shared/kernel/quantity-rule";

/** Input contracts. Messages are stable issue codes translated by presentation. */
const text = (max: number) =>
  z.string({ error: "required" }).trim().min(1, { error: "required" }).max(max, { error: "too_long" });

const optionalText = (max: number) =>
  z
    .string({ error: "invalid_type" })
    .trim()
    .max(max, { error: "too_long" })
    .nullish()
    .transform((value) => (value ? value : null));

/** Checkboxes submit "on" when checked and nothing otherwise. */
const checkbox = z
  .union([z.literal("on"), z.literal("true"), z.literal(true), z.literal("false"), z.literal(false)])
  .optional()
  .transform((value) => value === "on" || value === "true" || value === true);

export const uuidSchema = z.uuid({ error: "invalid_id" });

export const productSchema = z.object({
  sku: z.string({ error: "required" }).trim().min(1, { error: "required" }),
  name: text(150),
  description: optionalText(2000),
  vatRateBp: z.coerce
    .number({ error: "invalid_option" })
    .int({ error: "invalid_option" })
    .min(0, { error: "invalid_option" })
    .max(10_000, { error: "invalid_option" }),
  isAvailable: checkbox,
});

export const formatSchema = z.object({
  name: text(100),
  unit: z.enum(MEASUREMENT_UNITS, { error: "invalid_option" }),
  decimals: z.coerce.number({ error: "invalid_option" }).int({ error: "invalid_option" }).min(0, { error: "invalid_option" }).max(3, { error: "invalid_option" }),
  minimum: z.string({ error: "required" }).trim().min(1, { error: "required" }),
  step: z.string({ error: "required" }).trim().min(1, { error: "required" }),
  /** Optional, in kg as typed ("0,5"); parsed by the domain (ADR-0019). */
  nominalWeight: z.string({ error: "invalid_type" }).trim().max(20, { error: "too_long" }).optional(),
  isAvailable: checkbox,
  sortOrder: z.preprocess(
    (value) => (value === "" || value === undefined ? 0 : value),
    z.coerce.number({ error: "invalid_type" }).int({ error: "invalid_type" }).min(0, { error: "invalid_type" }).max(999, { error: "invalid_type" }),
  ),
});

export const productListFilterSchema = z.object({
  search: z.string().trim().max(100, { error: "too_long" }).optional(),
  archive: z.preprocess((value) => (value === "" ? undefined : value), z.enum(["active", "archived"]).default("active")),
  page: z.coerce.number().int().min(1).default(1),
});

export const catalogFilterSchema = z.object({
  search: z.string().trim().max(100, { error: "too_long" }).optional(),
});

export const imageAltSchema = optionalText(200);
