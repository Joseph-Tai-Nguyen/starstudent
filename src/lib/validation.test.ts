import { describe, expect, it } from "vitest";
import { safeNextPath } from "./auth/redirects";
import { friendlyError } from "./errors";
import { familySchema, fieldErrors, missionSchema } from "./validation";

const childId = "33333333-3333-4333-8333-333333333331";
const baseMission = {
  title: "Make your bed",
  description: "",
  starValue: "3",
  recurrence: "once",
  weekdays: [],
  startOn: "2026-10-28",
  endOn: "",
  isActive: true,
  childIds: [childId],
};

describe("missionSchema", () => {
  it("accepts a valid one-time mission and coerces stars", () => {
    const r = missionSchema.safeParse(baseMission);
    expect(r.success).toBe(true);
    expect(r.data?.starValue).toBe(3);
  });

  it("requires at least one child", () => {
    const r = missionSchema.safeParse({ ...baseMission, childIds: [] });
    expect(r.success).toBe(false);
    expect(fieldErrors(r.error!).childIds).toBeDefined();
  });

  it("requires weekdays for weekly missions", () => {
    const r = missionSchema.safeParse({ ...baseMission, recurrence: "weekly" });
    expect(r.success).toBe(false);
    expect(fieldErrors(r.error!).weekdays).toBeDefined();
    expect(missionSchema.safeParse({ ...baseMission, recurrence: "weekly", weekdays: ["1", "4"] }).success).toBe(true);
  });

  it("rejects end dates before the start", () => {
    const r = missionSchema.safeParse({ ...baseMission, recurrence: "daily", endOn: "2026-10-01" });
    expect(r.success).toBe(false);
    expect(fieldErrors(r.error!).endOn).toBeDefined();
  });

  it("bounds the star value", () => {
    expect(missionSchema.safeParse({ ...baseMission, starValue: "0" }).success).toBe(false);
    expect(missionSchema.safeParse({ ...baseMission, starValue: "101" }).success).toBe(false);
    expect(missionSchema.safeParse({ ...baseMission, starValue: "2.5" }).success).toBe(false);
  });
});

describe("familySchema", () => {
  const base = { name: "Rivera Family", timezone: "America/Toronto", pin: "1234", pinConfirm: "1234" };

  it("accepts a valid family", () => {
    expect(familySchema.safeParse(base).success).toBe(true);
  });

  it("rejects bad PINs, mismatches and unknown timezones", () => {
    expect(familySchema.safeParse({ ...base, pin: "12", pinConfirm: "12" }).success).toBe(false);
    expect(familySchema.safeParse({ ...base, pin: "abcd", pinConfirm: "abcd" }).success).toBe(false);
    expect(familySchema.safeParse({ ...base, pinConfirm: "4321" }).success).toBe(false);
    expect(familySchema.safeParse({ ...base, timezone: "Mars/Olympus" }).success).toBe(false);
  });
});

describe("safeNextPath", () => {
  it("allows same-site paths only", () => {
    expect(safeNextPath("/missions?x=1")).toBe("/missions?x=1");
    expect(safeNextPath("https://evil.example")).toBe("/dashboard");
    expect(safeNextPath("//evil.example")).toBe("/dashboard");
    expect(safeNextPath("/\\evil.example")).toBe("/dashboard");
    expect(safeNextPath(null, "/")).toBe("/");
  });
});

describe("friendlyError", () => {
  it("maps domain error codes and hides unknown errors", () => {
    expect(friendlyError({ message: "insufficient_stars" })).toBe("Not enough stars for that yet.");
    expect(friendlyError({ message: "permission denied for table star_ledger", code: "42501" })).toBe(
      "You don't have permission to do that.",
    );
    const original = console.error;
    console.error = () => {};
    expect(friendlyError({ message: 'relation "secret" does not exist', code: "42P01" })).toBe(
      "Something went wrong. Please try again.",
    );
    console.error = original;
  });
});
