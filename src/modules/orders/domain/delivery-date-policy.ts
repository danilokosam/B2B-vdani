import { validationError, type AppError } from "@/shared/kernel/errors";
import type { LocalDate, ZonedNow } from "@/shared/kernel/local-date";
import { err, ok, type Result } from "@/shared/kernel/result";

export const MAX_LEAD_DAYS = 14;
export const MAX_HORIZON_DAYS = 90;

/** Delivery rules as configured by the admin (ADR-0013). Never hard-coded. */
export interface DeliverySchedule {
  /** ISO weekdays, 1 = Monday … 7 = Sunday; sorted, unique, at least one. */
  readonly deliveryWeekdays: readonly number[];
  /** Orders placed at or after this local time count from the next day. */
  readonly cutoffMinutes: number;
  /** Days between ordering (before the cutoff) and the earliest delivery. */
  readonly leadDays: number;
  /** How many days ahead a delivery date may be booked. */
  readonly horizonDays: number;
}

export function createDeliverySchedule(props: DeliverySchedule): Result<DeliverySchedule, AppError> {
  const weekdays = [...new Set(props.deliveryWeekdays)].sort((a, b) => a - b);
  if (weekdays.length === 0 || weekdays.some((day) => !Number.isInteger(day) || day < 1 || day > 7)) {
    return err(validationError("INVALID_DELIVERY_WEEKDAYS", "Choose at least one delivery weekday", { field: "deliveryWeekdays" }));
  }
  if (!Number.isInteger(props.cutoffMinutes) || props.cutoffMinutes < 0 || props.cutoffMinutes > 1439) {
    return err(validationError("INVALID_CUTOFF_TIME", "Cutoff must be a time of day", { field: "cutoffTime" }));
  }
  if (!Number.isInteger(props.leadDays) || props.leadDays < 0 || props.leadDays > MAX_LEAD_DAYS) {
    return err(validationError("INVALID_LEAD_DAYS", `Lead days must be between 0 and ${MAX_LEAD_DAYS}`, { field: "leadDays" }));
  }
  if (!Number.isInteger(props.horizonDays) || props.horizonDays < 1 || props.horizonDays > MAX_HORIZON_DAYS || props.horizonDays < props.leadDays) {
    return err(
      validationError("INVALID_HORIZON_DAYS", `Horizon must be between the lead days and ${MAX_HORIZON_DAYS}`, { field: "horizonDays" }),
    );
  }
  return ok({ deliveryWeekdays: weekdays, cutoffMinutes: props.cutoffMinutes, leadDays: props.leadDays, horizonDays: props.horizonDays });
}

function earliestDate(schedule: DeliverySchedule, now: ZonedNow): LocalDate {
  const pastCutoff = now.minutesOfDay >= schedule.cutoffMinutes ? 1 : 0;
  return now.date.addDays(schedule.leadDays + pastCutoff);
}

/** Dates the customer may choose, in order, from the earliest to the horizon. */
export function availableDeliveryDates(schedule: DeliverySchedule, now: ZonedNow, blackoutDates: readonly LocalDate[]): LocalDate[] {
  const blocked = new Set(blackoutDates.map(String));
  const last = now.date.addDays(schedule.horizonDays);
  const dates: LocalDate[] = [];
  for (let day = earliestDate(schedule, now); day.compareTo(last) <= 0; day = day.addDays(1)) {
    if (schedule.deliveryWeekdays.includes(day.isoWeekday) && !blocked.has(day.toString())) dates.push(day);
  }
  return dates;
}

/** Re-validates a chosen date on the server; the client's list is never trusted. */
export function checkDeliveryDate(
  schedule: DeliverySchedule,
  now: ZonedNow,
  blackoutDates: readonly LocalDate[],
  requested: LocalDate,
): Result<LocalDate, AppError> {
  const allowed = availableDeliveryDates(schedule, now, blackoutDates).some((date) => date.equals(requested));
  return allowed
    ? ok(requested)
    : err(validationError("DELIVERY_DATE_NOT_AVAILABLE", "This delivery date is not available", { field: "deliveryDate" }));
}
