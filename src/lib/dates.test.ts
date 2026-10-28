import { describe, expect, it } from "vitest";
import { addDays, daysBetween, isIsoDate, resolveDateRange, todayInTimeZone, weekdayOf } from "./dates";

describe("todayInTimeZone", () => {
  // 2026-01-15 04:30 UTC is still 2026-01-14 in Toronto (UTC-5) but already the 15th in UTC.
  const instant = new Date("2026-01-15T04:30:00Z");

  it("uses the workspace timezone, not UTC", () => {
    expect(todayInTimeZone("America/Toronto", instant)).toBe("2026-01-14");
    expect(todayInTimeZone("UTC", instant)).toBe("2026-01-15");
    expect(todayInTimeZone("Asia/Tokyo", instant)).toBe("2026-01-15");
  });

  it("flips at local midnight", () => {
    expect(todayInTimeZone("America/Toronto", new Date("2026-01-15T04:59:59Z"))).toBe("2026-01-14");
    expect(todayInTimeZone("America/Toronto", new Date("2026-01-15T05:00:00Z"))).toBe("2026-01-15");
  });
});

describe("calendar arithmetic", () => {
  it("adds days across month and leap-year boundaries", () => {
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  });

  it("is unaffected by daylight saving changes", () => {
    // DST starts in North America on 2026-03-08.
    expect(addDays("2026-03-07", 2)).toBe("2026-03-09");
    expect(daysBetween("2026-03-07", "2026-03-09")).toBe(2);
  });

  it("reports weekdays like Postgres extract(dow)", () => {
    expect(weekdayOf("2026-10-25")).toBe(0); // Sunday
    expect(weekdayOf("2026-10-28")).toBe(3); // Wednesday
  });

  it("validates ISO dates strictly", () => {
    expect(isIsoDate("2026-02-28")).toBe(true);
    expect(isIsoDate("2026-02-30")).toBe(false);
    expect(isIsoDate("2026-2-3")).toBe(false);
    expect(isIsoDate(undefined)).toBe(false);
  });
});

describe("resolveDateRange", () => {
  const now = new Date("2026-10-28T15:00:00Z");
  const tz = "America/Toronto";

  it("defaults to the last 7 days, inclusive of today", () => {
    expect(resolveDateRange({}, tz, now)).toMatchObject({ preset: "7d", from: "2026-10-22", to: "2026-10-28" });
  });

  it("supports 30 days and month-to-date", () => {
    expect(resolveDateRange({ range: "30d" }, tz, now)).toMatchObject({ from: "2026-09-29", to: "2026-10-28" });
    expect(resolveDateRange({ range: "month" }, tz, now)).toMatchObject({ from: "2026-10-01", to: "2026-10-28" });
  });

  it("accepts a custom range and swaps reversed dates", () => {
    expect(resolveDateRange({ range: "custom", from: "2026-10-10", to: "2026-10-01" }, tz, now)).toMatchObject({
      preset: "custom",
      from: "2026-10-01",
      to: "2026-10-10",
    });
  });

  it("caps custom ranges at one year", () => {
    const r = resolveDateRange({ range: "custom", from: "2020-01-01", to: "2026-10-28" }, tz, now);
    expect(daysBetween(r.from, r.to)).toBe(365);
  });

  it("falls back to 7 days for invalid custom input", () => {
    expect(resolveDateRange({ range: "custom", from: "nope", to: "2026-10-01" }, tz, now).preset).toBe("7d");
  });
});
