import { validationError, type AppError } from "./errors";
import { err, ok, type Result } from "./result";

const MS_PER_DAY = 86_400_000;
const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * A calendar date with no time and no time zone ("2026-12-07"). Delivery
 * dates are business days, not instants: storing them as `Date` would shift
 * them when the server and the business are in different time zones.
 * Internally it counts days since 1970-01-01 so arithmetic is exact.
 */
export class LocalDate {
  private constructor(private readonly epochDay: number) {}

  static parse(input: string): Result<LocalDate, AppError> {
    const match = ISO_DATE.exec(input);
    const invalid = err(validationError("INVALID_DATE", "Date must be a valid YYYY-MM-DD calendar date"));
    if (!match) return invalid;
    const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
    const ms = Date.UTC(year, month - 1, day);
    const check = new Date(ms);
    // Date.UTC rolls 2026-02-30 over to March: compare back to catch impossible dates.
    if (check.getUTCFullYear() !== year || check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day) return invalid;
    return ok(new LocalDate(ms / MS_PER_DAY));
  }

  static fromParts(year: number, month: number, day: number): LocalDate {
    const parsed = LocalDate.parse(`${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`);
    if (!parsed.ok) throw new RangeError(`Invalid calendar date ${year}-${month}-${day}`);
    return parsed.value;
  }

  addDays(days: number): LocalDate {
    return new LocalDate(this.epochDay + days);
  }

  /** 1 = Monday … 7 = Sunday (ISO 8601). */
  get isoWeekday(): number {
    // 1970-01-01 was a Thursday (ISO 4).
    return ((((this.epochDay + 3) % 7) + 7) % 7) + 1;
  }

  get year(): number {
    return new Date(this.epochDay * MS_PER_DAY).getUTCFullYear();
  }

  /** Whole days from `earlier` to this date (negative when `earlier` is later). */
  daysSince(earlier: LocalDate): number {
    return this.epochDay - earlier.epochDay;
  }

  compareTo(other: LocalDate): -1 | 0 | 1 {
    return this.epochDay < other.epochDay ? -1 : this.epochDay > other.epochDay ? 1 : 0;
  }

  equals(other: LocalDate): boolean {
    return this.epochDay === other.epochDay;
  }

  toString(): string {
    return new Date(this.epochDay * MS_PER_DAY).toISOString().slice(0, 10);
  }
}

export interface ZonedNow {
  readonly date: LocalDate;
  readonly minutesOfDay: number;
}

/** The business-local date and time of an instant (uses the runtime's time-zone database). */
export function zonedNow(instant: Date, timeZone: string): ZonedNow {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(instant);
  const part = (type: Intl.DateTimeFormatPartTypes) => Number(parts.find((p) => p.type === type)?.value);
  return {
    date: LocalDate.fromParts(part("year"), part("month"), part("day")),
    minutesOfDay: part("hour") * 60 + part("minute"),
  };
}
