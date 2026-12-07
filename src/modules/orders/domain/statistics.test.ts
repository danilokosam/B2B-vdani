import { describe, expect, it } from "vitest";
import { LocalDate } from "@/shared/kernel/local-date";
import { Money } from "@/shared/kernel/money";
import { changeBasisPoints, fillWeeks, parseWeeks, statisticsPeriod, upcomingPeriod, weekStartOf } from "./statistics";

const day = (iso: string) => {
  const parsed = LocalDate.parse(iso);
  if (!parsed.ok) throw new Error(iso);
  return parsed.value;
};

describe("weekStartOf", () => {
  it("returns the Monday of the ISO week", () => {
    expect(weekStartOf(day("2026-12-07")).toString()).toBe("2026-12-07"); // Monday
    expect(weekStartOf(day("2026-12-13")).toString()).toBe("2026-12-07"); // Sunday
    expect(weekStartOf(day("2027-01-01")).toString()).toBe("2026-12-28"); // across the year
  });
});

describe("parseWeeks", () => {
  it("accepts the offered periods and falls back to 12 weeks", () => {
    expect(parseWeeks("4")).toBe(4);
    expect(parseWeeks(52)).toBe(52);
    for (const value of [undefined, "", "5", "abc", "-4", "1000", 12.5]) expect(parseWeeks(value)).toBe(12);
  });
});

describe("statisticsPeriod", () => {
  it("ends with the current week and lists every week from Monday to Sunday", () => {
    const period = statisticsPeriod(day("2026-12-09"), 4);
    expect(period.from.toString()).toBe("2026-11-16");
    expect(period.to.toString()).toBe("2026-12-13");
    expect(period.weekStarts.map(String)).toEqual(["2026-11-16", "2026-11-23", "2026-11-30", "2026-12-07"]);
  });
});

describe("upcomingPeriod", () => {
  it("starts next Monday and never overlaps the current week", () => {
    const period = upcomingPeriod(day("2026-12-13"), 3); // a Sunday
    expect(period.from.toString()).toBe("2026-12-14");
    expect(period.to.toString()).toBe("2027-01-03");
    expect(period.weekStarts.map(String)).toEqual(["2026-12-14", "2026-12-21", "2026-12-28"]);
  });
});

describe("fillWeeks", () => {
  it("shows weeks without orders as zero and ignores rows outside the period", () => {
    const period = statisticsPeriod(day("2026-12-09"), 4);
    const weeks = fillWeeks(period, [
      { weekStart: day("2026-11-23"), net: Money.fromCents(12_345), orderCount: 3 },
      { weekStart: day("2026-12-07"), net: Money.fromCents(500), orderCount: 1 },
      { weekStart: day("2026-12-14"), net: Money.fromCents(999), orderCount: 9 },
    ]);
    expect(weeks.map((week) => [week.weekStart.toString(), week.net.cents, week.orderCount])).toEqual([
      ["2026-11-16", 0n, 0],
      ["2026-11-23", 12_345n, 3],
      ["2026-11-30", 0n, 0],
      ["2026-12-07", 500n, 1],
    ]);
  });
});

describe("changeBasisPoints", () => {
  it("is the change from the previous amount, in basis points rounded half away from zero", () => {
    expect(changeBasisPoints(Money.fromCents(150), Money.fromCents(100))).toBe(5000);
    expect(changeBasisPoints(Money.fromCents(50), Money.fromCents(100))).toBe(-5000);
    expect(changeBasisPoints(Money.fromCents(2), Money.fromCents(3))).toBe(-3333);
    expect(changeBasisPoints(Money.fromCents(100), Money.fromCents(100))).toBe(0);
  });

  it("has no percentage when there is nothing to compare with", () => {
    expect(changeBasisPoints(Money.fromCents(100), Money.zero())).toBeNull();
  });

  it("stays exact beyond 2^53 cents", () => {
    const big = 10n ** 18n;
    expect(changeBasisPoints(Money.fromCents(big * 2n), Money.fromCents(big))).toBe(10_000);
  });
});
