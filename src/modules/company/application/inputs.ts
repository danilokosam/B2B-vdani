import { z } from "zod";
import { parseSpanishTaxId } from "@/shared/kernel/tax-id";
import { PRICE_DISPLAY_MODES } from "../domain/company-settings";

/** Input contracts. Messages are stable issue codes translated by presentation. */
const blankToNull = (value: unknown) => (typeof value === "string" && value.trim() === "" ? null : value);

/** Optional field: empty means "not set"; a filled value must pass `schema`. */
const optional = <T extends z.ZodType<string>>(schema: T) => z.preprocess(blankToNull, schema.nullish().transform((value) => value ?? null));

const text = (max: number) => z.string({ error: "invalid_type" }).trim().max(max, { error: "too_long" });

const taxId = z.string({ error: "invalid_type" }).transform((value, ctx) => {
  const parsed = parseSpanishTaxId(value);
  if (!parsed.ok) {
    ctx.addIssue({ code: "custom", message: "invalid_tax_id" });
    return z.NEVER;
  }
  return parsed.value.value;
});

export const LEGAL_TEXT_MAX_LENGTH = 1000;

export const companySettingsSchema = z.object({
  legalName: optional(text(200)),
  commercialName: optional(text(200)),
  taxId: optional(taxId),
  fiscalAddressLine: optional(text(200)),
  fiscalPostalCode: optional(z.string({ error: "invalid_type" }).trim().regex(/^\d{5}$/, { error: "invalid_postal_code" })),
  fiscalCity: optional(text(100)),
  fiscalProvince: optional(text(100)),
  phone: optional(z.string({ error: "invalid_type" }).trim().regex(/^\+?[0-9][0-9 ()-]{7,18}[0-9]$/, { error: "invalid_phone" })),
  email: optional(z.string({ error: "invalid_type" }).trim().toLowerCase().pipe(z.email({ error: "invalid_email" }).max(254, { error: "too_long" }))),
  mercantileRegistry: optional(text(300)),
  sanitaryRegistryNumber: optional(text(50)),
  deliveryNoteLegalText: optional(text(LEGAL_TEXT_MAX_LENGTH)),
  priceDisplayMode: z.enum(PRICE_DISPLAY_MODES, { error: "invalid_option" }),
  defaultDeliveryNote: z.enum(["VALUED", "NOT_VALUED"], { error: "invalid_option" }),
});
