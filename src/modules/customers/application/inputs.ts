import { z } from "zod";
import { BUSINESS_TYPES, CUSTOMER_STATUSES, REJECTION_REASON_MAX_LENGTH } from "../domain/customer";
import { parseSpanishTaxId } from "@/shared/kernel/tax-id";

/**
 * Input contracts. Error messages are stable codes (not user text); the
 * presentation layer translates them to Spanish.
 */
// An empty field reports "required" (first issue wins in parseInput), a short one "too_short".
const text = (min: number, max: number) =>
  z
    .string({ error: "required" })
    .trim()
    .min(1, { error: "required" })
    .min(min, { error: "too_short" })
    .max(max, { error: "too_long" });

const optionalText = (max: number) =>
  z
    .string({ error: "invalid_type" })
    .trim()
    .max(max, { error: "too_long" })
    .nullish()
    .transform((value) => (value ? value : null));

export const emailSchema = z.string({ error: "required" }).trim().toLowerCase().pipe(z.email({ error: "invalid_email" }).max(254, { error: "too_long" }));

const phoneSchema = z
  .string({ error: "required" })
  .trim()
  .regex(/^\+?[0-9][0-9 ()-]{7,18}[0-9]$/, { error: "invalid_phone" });

const taxIdSchema = z
  .string({ error: "required" })
  .transform((value, ctx) => {
    const parsed = parseSpanishTaxId(value);
    if (!parsed.ok) {
      ctx.addIssue({ code: "custom", message: "invalid_tax_id" });
      return z.NEVER;
    }
    return parsed.value.value;
  });

export const postalAddressSchema = z.object({
  line: text(3, 200),
  city: text(2, 100),
  postalCode: z.string({ error: "required" }).trim().regex(/^\d{5}$/, { error: "invalid_postal_code" }),
  province: text(2, 100),
});

export const deliveryAddressSchema = postalAddressSchema.extend({ instructions: optionalText(500) });

export const uuidSchema = z.uuid({ error: "invalid_id" });

/** HTML forms submit "" for an unselected <select>: treat it as "no value". */
const emptyAsUndefined = (value: unknown) => (value === "" ? undefined : value);

const businessData = {
  businessName: text(2, 150),
  taxId: taxIdSchema,
  businessType: z.enum(BUSINESS_TYPES, { error: "invalid_option" }),
  contactName: text(2, 120),
  email: emailSchema,
  phone: phoneSchema,
  billingAddress: postalAddressSchema,
  estimatedOrderVolume: optionalText(200),
};

export const registrationSchema = z.object({
  ...businessData,
  deliveryAddress: deliveryAddressSchema.nullish(),
  // 72 bytes is the bcrypt limit used by the auth provider.
  password: z.string({ error: "required" }).min(10, { error: "too_short" }).max(72, { error: "too_long" }),
});

export const adminCustomerUpdateSchema = z.object({
  ...businessData,
  deliveryAddress: deliveryAddressSchema,
  notes: optionalText(2000),
  priceListId: z.preprocess(emptyAsUndefined, uuidSchema.nullish()).transform((value) => value ?? null),
});

export const profileUpdateSchema = z.object({
  contactName: text(2, 120),
  phone: phoneSchema,
  deliveryAddress: deliveryAddressSchema,
});

export const customerListFilterSchema = z.object({
  status: z.preprocess(emptyAsUndefined, z.enum(CUSTOMER_STATUSES, { error: "invalid_option" }).optional()),
  search: z.string().trim().max(100, { error: "too_long" }).optional(),
  page: z.coerce.number().int().min(1).default(1),
});

export const approveSchema = z.object({ customerId: uuidSchema, priceListId: uuidSchema });
export const rejectSchema = z.object({ customerId: uuidSchema, reason: text(1, REJECTION_REASON_MAX_LENGTH) });
export const customerIdSchema = z.object({ customerId: uuidSchema });
