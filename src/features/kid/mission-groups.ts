import { addDays } from "@/lib/dates";

/** Earlier daily missions: the previous 6 days, so with today the kid sees one week. */
export const DAILY_LOOKBACK_DAYS = 6;
/** Earlier one-time and certain-days missions: the previous 30 days. */
export const OTHER_LOOKBACK_DAYS = 30;

export type Group<T> = { key: string; items: T[] };

/** First calendar date (inclusive) of each "still time to finish" window. */
export function earlierWindows(today: string) {
  return {
    dailyFrom: addDays(today, -DAILY_LOOKBACK_DAYS),
    otherFrom: addDays(today, -OTHER_LOOKBACK_DAYS),
    to: addDays(today, -1),
  };
}

function groupBy<T extends { due_on: string }>(items: T[], keyOf: (due: string) => string): Group<T>[] {
  const map = new Map<string, T[]>();
  for (const item of items) {
    const key = keyOf(item.due_on);
    const list = map.get(key);
    if (list) list.push(item);
    else map.set(key, [item]);
  }
  // Newest group first; keep each group's items newest first too.
  return [...map.entries()]
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([key, list]) => ({ key, items: [...list].sort((x, y) => y.due_on.localeCompare(x.due_on)) }));
}

/** Group by calendar date ("YYYY-MM-DD"), newest day first. */
export function groupByDay<T extends { due_on: string }>(items: T[]): Group<T>[] {
  return groupBy(items, (due) => due);
}

/** Group by calendar month ("YYYY-MM"), newest month first. */
export function groupByMonth<T extends { due_on: string }>(items: T[]): Group<T>[] {
  return groupBy(items, (due) => due.slice(0, 7));
}
