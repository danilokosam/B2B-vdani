import { z } from "zod";
import { ORDER_STATUSES } from "../domain/order-status";

/** Input contracts. Messages are stable issue codes translated by presentation. */
export const uuidSchema = z.uuid({ error: "invalid_id" });

const quantityText = z.string({ error: "required" }).trim().min(1, { error: "required" }).max(20, { error: "invalid_quantity_format" });

export const cartLineInputSchema = z.object({
  formatId: uuidSchema,
  quantity: quantityText,
});

const optionalText = (max: number) =>
  z
    .string({ error: "invalid_type" })
    .trim()
    .max(max, { error: "too_long" })
    .nullish()
    .transform((value) => (value ? value : null));

export const ORDER_NOTES_MAX_LENGTH = 500;
export const STATUS_REASON_MAX_LENGTH = 500;

export const placeOrderSchema = z.object({
  deliveryDate: z.string({ error: "required" }).trim().min(1, { error: "required" }),
  notes: optionalText(ORDER_NOTES_MAX_LENGTH),
  cartVersion: z.coerce.number({ error: "invalid_type" }).int({ error: "invalid_type" }).min(0, { error: "invalid_type" }),
});

export const statusReasonSchema = z.object({ reason: optionalText(STATUS_REASON_MAX_LENGTH) });

export const orderListSchema = z.object({ page: z.coerce.number().int().min(1).catch(1).default(1) });

const intField = (min: number, max: number) =>
  z.coerce.number({ error: "invalid_type" }).int({ error: "invalid_type" }).min(min, { error: "out_of_range" }).max(max, { error: "out_of_range" });

/** Checkbox groups submit nothing, one string or several. */
const weekdays = z.preprocess(
  (value) => (value === undefined ? [] : Array.isArray(value) ? value : [value]),
  z.array(z.coerce.number({ error: "invalid_option" }).int({ error: "invalid_option" })),
);

export const deliverySettingsSchema = z.object({
  deliveryWeekdays: weekdays,
  cutoffTime: z.string({ error: "required" }).regex(/^([01]\d|2[0-3]):[0-5]\d$/, { error: "invalid_time" }),
  leadDays: intField(0, 365),
  horizonDays: intField(0, 365),
  minimumOrder: z.preprocess((value) => (value === undefined || value === "" ? "0" : value), z.string().trim()),
});

export const blackoutDateSchema = z.object({
  date: z.string({ error: "required" }).trim().min(1, { error: "required" }),
  reason: optionalText(200),
});

/** GET filter forms submit empty strings for unused fields. */
const blankToUndefined = (value: unknown) => (value === "" || value === null ? undefined : value);

export const adminOrderListSchema = z.object({
  status: z.preprocess(blankToUndefined, z.enum(ORDER_STATUSES, { error: "invalid_option" }).optional()),
  date: z.preprocess(blankToUndefined, z.string().trim().max(20, { error: "invalid_date" }).optional()),
  search: z.preprocess(blankToUndefined, z.string().trim().max(100, { error: "too_long" }).optional()),
  route: z.preprocess(blankToUndefined, uuidSchema.optional()),
  page: z.preprocess(blankToUndefined, z.coerce.number().int().min(1).catch(1).default(1)),
});

/** Checkboxes submit "on" when checked and nothing otherwise. */
const checkbox = z
  .union([z.literal("on"), z.literal("true"), z.literal(true), z.literal("false"), z.literal(false)])
  .optional()
  .transform((value) => value === "on" || value === "true" || value === true);

export const consolidationSchema = z.object({
  date: z.preprocess(blankToUndefined, z.string().trim().max(20, { error: "invalid_date" }).optional()),
  includePending: checkbox,
});
