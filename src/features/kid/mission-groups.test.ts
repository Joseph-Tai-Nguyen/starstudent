import { describe, expect, it } from "vitest";
import { earlierWindows, groupByDay, groupByMonth } from "./mission-groups";

const a = (id: string, due_on: string) => ({ id, due_on });

describe("earlierWindows", () => {
  it("covers one week for daily missions and 30 days for the rest, ending yesterday", () => {
    expect(earlierWindows("2026-11-18")).toEqual({
      dailyFrom: "2026-11-12",
      otherFrom: "2026-10-19",
      to: "2026-11-17",
    });
  });

  it("crosses month and year boundaries", () => {
    expect(earlierWindows("2026-01-03")).toEqual({
      dailyFrom: "2025-12-28",
      otherFrom: "2025-12-04",
      to: "2026-01-02",
    });
  });
});

describe("groupByDay", () => {
  it("groups by date with the newest day first", () => {
    const groups = groupByDay([a("1", "2026-11-15"), a("2", "2026-11-17"), a("3", "2026-11-15")]);
    expect(groups.map((g) => g.key)).toEqual(["2026-11-17", "2026-11-15"]);
    expect(groups[1].items.map((i) => i.id)).toEqual(["1", "3"]);
  });

  it("returns nothing for no items", () => {
    expect(groupByDay([])).toEqual([]);
  });
});

describe("groupByMonth", () => {
  it("groups by month, newest month first, items newest first", () => {
    const groups = groupByMonth([
      a("1", "2026-10-20"),
      a("2", "2026-11-02"),
      a("3", "2026-10-30"),
      a("4", "2026-11-10"),
    ]);
    expect(groups.map((g) => g.key)).toEqual(["2026-11", "2026-10"]);
    expect(groups[0].items.map((i) => i.id)).toEqual(["4", "2"]);
    expect(groups[1].items.map((i) => i.id)).toEqual(["3", "1"]);
  });
});
