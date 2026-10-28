/**
 * Date helpers. Calendar dates are ISO strings ("YYYY-MM-DD") interpreted in the
 * workspace timezone. Timestamps are stored in UTC and only formatted for display.
 */

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
export const MAX_RANGE_DAYS = 366;

export type RangePreset = "7d" | "30d" | "month" | "custom";

export type DateRange = {
  preset: RangePreset;
  from: string;
  to: string;
  label: string;
};

export function isIsoDate(value: unknown): value is string {
  if (typeof value !== "string" || !ISO_DATE.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

export function isValidTimeZone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

/** Today's calendar date in the given IANA timezone. */
export function todayInTimeZone(timeZone: string, now: Date = new Date()): string {
  // en-CA formats as YYYY-MM-DD.
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

export function addDays(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Whole days from `from` to `to` (to - from). */
export function daysBetween(from: string, to: string): number {
  const ms = Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`);
  return Math.round(ms / 86_400_000);
}

export function startOfMonth(isoDate: string): string {
  return `${isoDate.slice(0, 7)}-01`;
}

/** 0 = Sunday … 6 = Saturday, matching Postgres extract(dow). */
export function weekdayOf(isoDate: string): number {
  return new Date(`${isoDate}T00:00:00Z`).getUTCDay();
}

export function formatDate(isoDate: string, options?: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "UTC",
    month: "short",
    day: "numeric",
    year: "numeric",
    ...options,
  }).format(new Date(`${isoDate}T00:00:00Z`));
}

export function formatDateTime(timestamp: string, timeZone: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(timestamp));
}

/**
 * Resolve a dashboard range. Both ends are inclusive calendar dates in the
 * workspace timezone. Invalid custom input falls back to the last 7 days.
 */
export function resolveDateRange(
  input: { range?: string; from?: string; to?: string },
  timeZone: string,
  now: Date = new Date(),
): DateRange {
  const today = todayInTimeZone(timeZone, now);

  if (input.range === "custom" && isIsoDate(input.from) && isIsoDate(input.to)) {
    let { from, to } = input as { from: string; to: string };
    if (from > to) [from, to] = [to, from];
    if (daysBetween(from, to) > MAX_RANGE_DAYS - 1) from = addDays(to, -(MAX_RANGE_DAYS - 1));
    return { preset: "custom", from, to, label: `${formatDate(from)} – ${formatDate(to)}` };
  }
  if (input.range === "30d") {
    return { preset: "30d", from: addDays(today, -29), to: today, label: "Last 30 days" };
  }
  if (input.range === "month") {
    return { preset: "month", from: startOfMonth(today), to: today, label: "This month" };
  }
  return { preset: "7d", from: addDays(today, -6), to: today, label: "Last 7 days" };
}

/** Common IANA zones offered in settings; any valid zone is accepted. */
export const COMMON_TIME_ZONES = [
  "America/St_Johns",
  "America/Halifax",
  "America/Toronto",
  "America/Winnipeg",
  "America/Regina",
  "America/Edmonton",
  "America/Vancouver",
  "America/New_York",
  "America/Chicago",
  "America/Denver",
  "America/Los_Angeles",
  "America/Anchorage",
  "Pacific/Honolulu",
  "Europe/London",
  "Europe/Paris",
  "Europe/Berlin",
  "Asia/Kolkata",
  "Asia/Ho_Chi_Minh",
  "Asia/Singapore",
  "Asia/Tokyo",
  "Australia/Sydney",
  "Pacific/Auckland",
  "UTC",
];
