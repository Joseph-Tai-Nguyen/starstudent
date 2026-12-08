import { describe, expect, it } from "vitest";
import { formatPlayedMinutes, formatRemainingTime, isWindDown, remainingPercent, WIND_DOWN_SECONDS } from "./time";

describe("game time helpers", () => {
  it("formats remaining time in friendly language", () => {
    expect(formatRemainingTime(null)).toBe("Unlimited play");
    expect(formatRemainingTime(0)).toBe("Time's up");
    expect(formatRemainingTime(42)).toBe("Under 1 min left");
    expect(formatRemainingTime(60)).toBe("1 min left");
    expect(formatRemainingTime(61)).toBe("2 mins left");
    expect(formatRemainingTime(1800)).toBe("30 mins left");
  });

  it("flags wind-down only between 1 and 120 seconds", () => {
    expect(isWindDown(null)).toBe(false);
    expect(isWindDown(0)).toBe(false);
    expect(isWindDown(1)).toBe(true);
    expect(isWindDown(WIND_DOWN_SECONDS)).toBe(true);
    expect(isWindDown(WIND_DOWN_SECONDS + 1)).toBe(false);
  });

  it("computes remaining percentage safely", () => {
    expect(remainingPercent({ limit_seconds: null, remaining_seconds: null })).toBe(100);
    expect(remainingPercent({ limit_seconds: 1800, remaining_seconds: 900 })).toBe(50);
    expect(remainingPercent({ limit_seconds: 1800, remaining_seconds: 0 })).toBe(0);
    expect(remainingPercent({ limit_seconds: 0, remaining_seconds: 0 })).toBe(100);
  });

  it("formats played minutes for adult summaries", () => {
    expect(formatPlayedMinutes(0)).toBe("0 min");
    expect(formatPlayedMinutes(30)).toBe("< 1 min");
    expect(formatPlayedMinutes(60)).toBe("1 min");
    expect(formatPlayedMinutes(740)).toBe("12 min");
  });
});
