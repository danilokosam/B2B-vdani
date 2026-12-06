import { z } from "zod";

export const uuidSchema = z.uuid({ error: "invalid_id" });

export const priceListSchema = z.object({
  name: z.string({ error: "required" }).trim().min(1, { error: "required" }).max(80, { error: "too_long" }),
  description: z
    .string({ error: "invalid_type" })
    .trim()
    .max(300, { error: "too_long" })
    .nullish()
    .transform((value) => (value ? value : null)),
});

/**
 * Prices keyed by format id; values are raw strings validated by the domain
 * (parseNetPrice). `original` holds the values the form was rendered with, so
 * only fields the admin actually edited are applied.
 */
export const pricesInputSchema = z.object({
  prices: z.record(z.string(), z.string({ error: "invalid_price" })).default({}),
  original: z.record(z.string(), z.string()).default({}),
});

export const isUuid = (value: string) => uuidSchema.safeParse(value).success;
