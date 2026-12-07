import { z } from "zod";
import { requireAdmin, type Session } from "@/modules/identity";
import type { Clock } from "@/shared/kernel/clock";
import type { AppError } from "@/shared/kernel/errors";
import { zonedNow, type LocalDate } from "@/shared/kernel/local-date";
import { Money } from "@/shared/kernel/money";
import { parseInput } from "@/shared/kernel/parse-input";
import { ok, type Result } from "@/shared/kernel/result";
import { divideRoundHalfUp } from "@/shared/kernel/rounding";
import {
  changeBasisPoints,
  fillWeeks,
  INACTIVE_AFTER_DAYS,
  INACTIVE_CUSTOMERS_LIMIT,
  parseWeeks,
  STATISTICS_TOP_LIMIT,
  statisticsPeriod,
  UPCOMING_WEEKS,
  upcomingPeriod,
  weekStartOf,
  type StatisticsWeeks,
  type WeekTotal,
} from "../domain/statistics";
import type { ActiveCustomerSource, CustomerLastOrder, CustomerTotal, FormatTotal, OrderStatisticsRepository } from "./ports";

/** The period never fails validation: an unknown value shows the default (ADR-0031). */
const statisticsSchema = z.object({ weeks: z.unknown().optional() }).transform((value) => ({ weeks: parseWeeks(value.weeks) }));

export interface InactiveCustomer extends CustomerLastOrder {
  readonly daysSince: number;
}

export interface OrderStatisticsView {
  readonly weeks: StatisticsWeeks;
  readonly from: LocalDate;
  readonly to: LocalDate;
  /** Monday of the current week: it is still running, so its figures can grow. */
  readonly currentWeek: LocalDate;
  readonly weekly: readonly WeekTotal[];
  readonly totals: {
    readonly net: Money;
    readonly orderCount: number;
    /** Null when the period has no orders. */
    readonly averageOrder: Money | null;
  };
  readonly formats: readonly FormatTotal[];
  readonly customers: readonly CustomerTotal[];
  readonly inactiveCustomers: readonly InactiveCustomer[];
  /** Orders already placed for the weeks after the current one; not in `totals`. */
  readonly upcoming: {
    readonly from: LocalDate;
    readonly to: LocalDate;
    /** Only the weeks that have orders. */
    readonly weeks: readonly WeekTotal[];
    readonly net: Money;
    readonly orderCount: number;
  };
}

export interface OrderHighlightsView {
  /** Business-local today, for the "to deliver today" link. */
  readonly today: LocalDate;
  readonly pendingOrders: number;
  readonly ordersToday: number;
  readonly thisWeek: Money;
  readonly lastWeek: Money;
  /** Null when last week had no amount to compare with. */
  readonly changeBasisPoints: number | null;
}

interface StatisticsDeps {
  readonly statistics: OrderStatisticsRepository;
  readonly clock: Clock;
  /** Business time zone (`BUSINESS_TIMEZONE`): weeks and "today" are business days. */
  readonly timeZone: string;
}

/** The `/admin/estadisticas` screen (ADR-0031). */
export function makeGetOrderStatistics(deps: StatisticsDeps & { readonly customers: ActiveCustomerSource }) {
  return async (session: Session | null, input: unknown): Promise<Result<OrderStatisticsView, AppError>> => {
    const actor = requireAdmin(session);
    if (!actor.ok) return actor;
    const parsed = parseInput(statisticsSchema, input ?? {});
    if (!parsed.ok) return parsed;
    const { weeks } = parsed.value;
    const today = zonedNow(deps.clock.now(), deps.timeZone).date;
    const period = statisticsPeriod(today, weeks);
    const later = upcomingPeriod(today, UPCOMING_WEEKS);

    // Independent reads in parallel: each is one short transaction (ADR-0028).
    const [weekRows, upcomingRows, formats, customers, inactiveCustomers] = await Promise.all([
      deps.statistics.weeklyTotals(actor.value, period),
      deps.statistics.weeklyTotals(actor.value, later),
      deps.statistics.topFormats(actor.value, period, STATISTICS_TOP_LIMIT),
      deps.statistics.topCustomers(actor.value, period, STATISTICS_TOP_LIMIT),
      (async () => {
        const customerIds = await deps.customers.activeCustomerIds(actor.value);
        if (customerIds.length === 0) return [];
        const rows = await deps.statistics.customersLastOrderedBefore(actor.value, {
          customerIds,
          onOrBefore: today.addDays(-INACTIVE_AFTER_DAYS),
          limit: INACTIVE_CUSTOMERS_LIMIT,
        });
        return rows.map((row) => ({ ...row, daysSince: today.daysSince(row.lastDeliveryDate) }));
      })(),
    ]);

    const weekly = fillWeeks(period, weekRows);
    const net = Money.sum(weekly.map((week) => week.net));
    const orderCount = weekly.reduce((sum, week) => sum + week.orderCount, 0);
    const averageOrder = orderCount > 0 ? Money.fromCents(divideRoundHalfUp(net.cents, BigInt(orderCount))) : null;
    const upcomingWeeks = fillWeeks(later, upcomingRows).filter((week) => week.orderCount > 0);
    return ok({
      weeks,
      from: period.from,
      to: period.to,
      currentWeek: weekStartOf(today),
      weekly,
      totals: { net, orderCount, averageOrder },
      formats,
      customers,
      inactiveCustomers,
      upcoming: {
        from: later.from,
        to: later.to,
        weeks: upcomingWeeks,
        net: Money.sum(upcomingWeeks.map((week) => week.net)),
        orderCount: upcomingWeeks.reduce((sum, week) => sum + week.orderCount, 0),
      },
    });
  };
}

/** The three figures on the admin home (ADR-0031 §1). */
export function makeGetOrderHighlights(deps: StatisticsDeps) {
  return async (session: Session | null): Promise<Result<OrderHighlightsView, AppError>> => {
    const actor = requireAdmin(session);
    if (!actor.ok) return actor;
    const today = zonedNow(deps.clock.now(), deps.timeZone).date;
    const current = weekStartOf(today);
    const previous = current.addDays(-7);
    const [counts, weekRows] = await Promise.all([
      deps.statistics.highlightCounts(actor.value, today),
      deps.statistics.weeklyTotals(actor.value, { from: previous, to: current.addDays(6) }),
    ]);
    const netOf = (weekStart: LocalDate) => weekRows.find((row) => row.weekStart.equals(weekStart))?.net ?? Money.zero();
    const thisWeek = netOf(current);
    const lastWeek = netOf(previous);
    return ok({
      today,
      pendingOrders: counts.pending,
      ordersToday: counts.forDate,
      thisWeek,
      lastWeek,
      changeBasisPoints: changeBasisPoints(thisWeek, lastWeek),
    });
  };
}
