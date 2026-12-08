import type { GameLanguage, GameType } from "@/lib/validation";

export type ChildGameSettings = {
  daily_limit_minutes: number | null;
  weekend_limit_minutes: number | null;
  bonus_star_value: number;
  daily_bonus_cap: number;
  preferred_language: GameLanguage;
  math_level: number;
  reading_level: number;
};

/**
 * Lazy defaults matching the SQL RPCs when a child has no row in child_game_settings yet.
 */
export const DEFAULT_GAME_SETTINGS: ChildGameSettings = {
  daily_limit_minutes: 30,
  weekend_limit_minutes: 30,
  bonus_star_value: 1,
  daily_bonus_cap: 3,
  preferred_language: "both",
  math_level: 1,
  reading_level: 1,
};

export type GameTimeStatus = {
  usage_date: string;
  is_weekend: boolean;
  seconds_used: number;
  base_limit_minutes: number | null;
  bonus_minutes: number;
  limit_seconds: number | null;
  remaining_seconds: number | null;
  locked: boolean;
};

export type CompleteRoundResult = {
  round_no: number;
  bonus_requested: boolean;
  cap_reached: boolean;
  today_requests: number;
  daily_cap: number;
  star_value: number;
};

export function resolveGameSettings(
  row: {
    daily_limit_minutes: number | null;
    weekend_limit_minutes: number | null;
    bonus_star_value: number;
    daily_bonus_cap: number;
    preferred_language: string;
    math_level: number;
    reading_level: number;
  } | null,
): ChildGameSettings {
  if (!row) return { ...DEFAULT_GAME_SETTINGS };
  return {
    daily_limit_minutes: row.daily_limit_minutes,
    weekend_limit_minutes: row.weekend_limit_minutes,
    bonus_star_value: row.bonus_star_value,
    daily_bonus_cap: row.daily_bonus_cap,
    preferred_language: (row.preferred_language as GameLanguage) ?? "both",
    math_level: row.math_level,
    reading_level: row.reading_level,
  };
}

export function isGameType(value: string): value is GameType {
  return (
    value === "math" ||
    value === "coloring" ||
    value === "reading_en" ||
    value === "reading_fr" ||
    value === "writing_en" ||
    value === "writing_fr"
  );
}
