import { describe, expect, it } from "vitest";
import { LocalDate, zonedNow } from "./local-date";

const date = (iso: string) => {
  const parsed = LocalDate.parse(iso);
  if (!parsed.ok) throw new Error(`bad date ${iso}`);
  return parsed.value;
};

describe("LocalDate", () => {
  it("parses ISO calendar dates and prints them back", () => {
    expect(date("2026-12-07").toString()).toBe("2026-12-07");
    expect(date("2028-02-29").toString()).toBe("2028-02-29");
  });

  it("rejects malformed and impossible dates", () => {
    for (const bad of ["", "2026-2-1", "2026-13-01", "2026-02-30", "2027-02-29", "07/12/2026", "2026-12-07T00:00"]) {
      const result = LocalDate.parse(bad);
      expect(result.ok ? null : result.error.code).toBe("INVALID_DATE");
    }
  });

  it("adds days across months, years and leap days", () => {
    expect(date("2026-12-31").addDays(1).toString()).toBe("2027-01-01");
    expect(date("2028-02-28").addDays(1).toString()).toBe("2028-02-29");
    expect(date("2026-03-01").addDays(-1).toString()).toBe("2026-02-28");
    expect(date("2026-12-07").addDays(30).toString()).toBe("2027-01-06");
  });

  it("knows the ISO weekday (1 = Monday … 7 = Sunday)", () => {
    expect(date("2026-12-07").isoWeekday).toBe(1);
    expect(date("2026-12-12").isoWeekday).toBe(6);
    expect(date("2026-12-13").isoWeekday).toBe(7);
  });

  it("compares and exposes the year", () => {
    expect(date("2026-12-07").compareTo(date("2026-12-08"))).toBe(-1);
    expect(date("2026-12-08").compareTo(date("2026-12-07"))).toBe(1);
    expect(date("2026-12-07").equals(date("2026-12-07"))).toBe(true);
    expect(date("2027-01-01").year).toBe(2027);
  });

  it("counts whole days since an earlier date", () => {
    expect(date("2026-12-07").daysSince(date("2026-11-07"))).toBe(30);
    expect(date("2027-01-01").daysSince(date("2026-12-31"))).toBe(1);
    expect(date("2026-12-07").daysSince(date("2026-12-08"))).toBe(-1);
  });
});

describe("zonedNow", () => {
  it("returns the local date and minutes of the day in the given time zone", () => {
    // 23:30 UTC on 7 Dec is already 00:30 on 8 Dec in Madrid (UTC+1 in winter).
    const winter = zonedNow(new Date("2026-12-07T23:30:00Z"), "Europe/Madrid");
    expect(winter.date.toString()).toBe("2026-12-08");
    expect(winter.minutesOfDay).toBe(30);
    // Summer time: UTC+2.
    const summer = zonedNow(new Date("2026-07-01T10:15:00Z"), "Europe/Madrid");
    expect(summer.date.toString()).toBe("2026-07-01");
    expect(summer.minutesOfDay).toBe(12 * 60 + 15);
  });
});
