import type { GameTimeStatus } from "./settings";

/** Seconds remaining when we show the gentle wind-down banner. */
export const WIND_DOWN_SECONDS = 120;

/** Heartbeat cadence (ms) while a games tab is visible. */
export const HEARTBEAT_INTERVAL_MS = 30_000;

/** Max compact state JSON size in bytes (matches SQL 64 KB cap). */
export const MAX_GAME_STATE_BYTES = 65_536;

export function isWindDown(remainingSeconds: number | null): boolean {
  return remainingSeconds !== null && remainingSeconds > 0 && remainingSeconds <= WIND_DOWN_SECONDS;
}

/** Friendly, non-stressful remaining-time label for kids. */
export function formatRemainingTime(remainingSeconds: number | null): string {
  if (remainingSeconds === null) return "Unlimited play";
  if (remainingSeconds <= 0) return "Time's up";
  if (remainingSeconds < 60) return "Under 1 min left";
  const mins = Math.ceil(remainingSeconds / 60);
  return `${mins} ${mins === 1 ? "min" : "mins"} left`;
}

/** Percentage of today's play budget remaining (0..100). */
export function remainingPercent(status: Pick<GameTimeStatus, "limit_seconds" | "remaining_seconds">): number {
  if (status.limit_seconds === null || status.remaining_seconds === null || status.limit_seconds <= 0) {
    return 100;
  }
  return Math.max(0, Math.min(100, Math.round((status.remaining_seconds / status.limit_seconds) * 100)));
}

/** Format played seconds for adult summaries (e.g. "12 min", "< 1 min", "0 min"). */
export function formatPlayedMinutes(secondsUsed: number): string {
  if (secondsUsed <= 0) return "0 min";
  if (secondsUsed < 60) return "< 1 min";
  const mins = Math.round(secondsUsed / 60);
  return `${mins} min`;
}
