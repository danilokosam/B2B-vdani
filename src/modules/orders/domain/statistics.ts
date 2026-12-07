import type { LocalDate } from "@/shared/kernel/local-date";
import { Money } from "@/shared/kernel/money";
import { divideRoundHalfUp } from "@/shared/kernel/rounding";

/** Periods offered on the statistics screen, in weeks (ADR-0031). */
export const STATISTICS_PERIODS = [4, 12, 26, 52] as const;
export type StatisticsWeeks = (typeof STATISTICS_PERIODS)[number];
export const DEFAULT_STATISTICS_WEEKS: StatisticsWeeks = 12;

/** A display choice, not a business rule: who the office may want to call. */
export const INACTIVE_AFTER_DAYS = 30;
export const STATISTICS_TOP_LIMIT = 10;
export const INACTIVE_CUSTOMERS_LIMIT = 20;
/** About three months ahead: longer than the longest delivery horizon allowed (90 days). */
export const UPCOMING_WEEKS = 13;

/** A URL parameter is never an error here: anything unexpected shows the default period. */
export function parseWeeks(value: unknown): StatisticsWeeks {
  const number = typeof value === "string" && /^\d+$/.test(value) ? Number(value) : value;
  return STATISTICS_PERIODS.find((weeks) => weeks === number) ?? DEFAULT_STATISTICS_WEEKS;
}

/** Monday of the ISO week of `date`. */
export function weekStartOf(date: LocalDate): LocalDate {
  return date.addDays(1 - date.isoWeekday);
}

export interface StatisticsPeriod {
  readonly from: LocalDate;
  /** Inclusive: the Sunday of the current week. */
  readonly to: LocalDate;
  readonly weekStarts: readonly LocalDate[];
}

/** The last `weeks` ISO weeks, the current one included. */
export function statisticsPeriod(today: LocalDate, weeks: number): StatisticsPeriod {
  const current = weekStartOf(today);
  const weekStarts = Array.from({ length: weeks }, (_, index) => current.addDays(-7 * (weeks - 1 - index)));
  return { from: weekStarts[0] ?? current, to: current.addDays(6), weekStarts };
}

/**
 * The `weeks` ISO weeks after the current one. Orders due then are already
 * placed but kept apart from the history, so a period never mixes what has
 * happened with what is still to come (ADR-0031).
 */
export function upcomingPeriod(today: LocalDate, weeks: number): StatisticsPeriod {
  return statisticsPeriod(today.addDays(7 * weeks), weeks);
}

export interface WeekTotal {
  readonly weekStart: LocalDate;
  /** Net tax base of the week's non-cancelled orders (ADR-0031). */
  readonly net: Money;
  readonly orderCount: number;
}

/** One entry per week of the period, in order; weeks without orders are zero. */
export function fillWeeks(period: StatisticsPeriod, rows: readonly WeekTotal[]): WeekTotal[] {
  const byWeek = new Map(rows.map((row) => [row.weekStart.toString(), row]));
  return period.weekStarts.map((weekStart) => byWeek.get(weekStart.toString()) ?? { weekStart, net: Money.zero(), orderCount: 0 });
}

/**
 * Change from `previous` to `current` in basis points (5000 = +50 %), exact
 * in bigint; null when `previous` is zero, since no percentage makes sense.
 */
export function changeBasisPoints(current: Money, previous: Money): number | null {
  if (previous.isZero()) return null;
  return Number(divideRoundHalfUp((current.cents - previous.cents) * 10_000n, previous.cents));
}
