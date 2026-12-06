import { z } from "zod";

/** Input contracts. Messages are stable issue codes translated by presentation. */
const blankToUndefined = (value: unknown) => (value === "" || value === null ? undefined : value);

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

export const routeSchema = z.object({
  name: z.string({ error: "required" }).trim().min(1, { error: "required" }).max(100, { error: "too_long" }),
  description: optionalText(300),
  isActive: checkbox,
});

export const assignRouteSchema = z.object({
  routeId: z.preprocess(blankToUndefined, uuidSchema.optional()),
});

export const dateFilterSchema = z.object({
  date: z.preprocess(blankToUndefined, z.string().trim().max(20, { error: "invalid_date" }).optional()),
});

export const OBSERVATIONS_MAX_LENGTH = 1000;
export const VOID_REASON_MAX_LENGTH = 500;

export const observationsSchema = optionalText(OBSERVATIONS_MAX_LENGTH);

export const issueSchema = z.object({ valued: z.enum(["VALUED", "NOT_VALUED"], { error: "invalid_option" }) });

export const voidSchema = z.object({ reason: optionalText(VOID_REASON_MAX_LENGTH) });
