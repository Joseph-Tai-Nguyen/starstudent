import { clampMathLevel, type MathLevel } from "./engine";

export type RecentMathScore = {
  level: MathLevel;
  pct: number;
};

export type MathProfileState = {
  recent: RecentMathScore[];
  sprintBests: Partial<Record<string, number>>;
};

export type LevelSuggestion =
  | { kind: "up"; targetLevel: MathLevel; message: string }
  | { kind: "down"; targetLevel: MathLevel; message: string }
  | null;

export function parseMathProfile(raw: unknown): MathProfileState {
  if (!raw || typeof raw !== "object") return { recent: [], sprintBests: {} };
  const obj = raw as Record<string, unknown>;
  const recent: RecentMathScore[] = Array.isArray(obj.recent)
    ? obj.recent
        .filter((x): x is Record<string, unknown> => Boolean(x && typeof x === "object"))
        .map((x) => ({
          level: clampMathLevel(Number(x.level) || 1),
          pct: Math.max(0, Math.min(100, Math.round(Number(x.pct) || 0))),
        }))
        .slice(-10)
    : [];
  const sprintBests: Partial<Record<string, number>> = {};
  if (obj.sprintBests && typeof obj.sprintBests === "object") {
    for (const [k, v] of Object.entries(obj.sprintBests as Record<string, unknown>)) {
      if (/^[1-5]$/.test(k) && typeof v === "number" && v >= 0) {
        sprintBests[k] = Math.round(v);
      }
    }
  }
  return { recent, sprintBests };
}

export function appendPracticeScore(
  profile: MathProfileState,
  level: MathLevel,
  pct: number,
): MathProfileState {
  const next = [...profile.recent, { level, pct: Math.max(0, Math.min(100, Math.round(pct))) }].slice(-10);
  return { ...profile, recent: next };
}

export function recordSprintBest(
  profile: MathProfileState,
  level: MathLevel,
  score: number,
): MathProfileState {
  const key = String(level);
  const prev = profile.sprintBests[key] ?? 0;
  if (score <= prev) return profile;
  return {
    ...profile,
    sprintBests: { ...profile.sprintBests, [key]: score },
  };
}

/**
 * Simple adaptive suggestion:
 * - 3 consecutive Practice rounds at currentLevel with >= 90% -> suggest moving up.
 * - 2 consecutive Practice rounds at currentLevel with < 50% -> suggest warming up one level down.
 */
export function getLevelSuggestion(profile: MathProfileState, currentLevel: MathLevel): LevelSuggestion {
  const sameLevel = profile.recent.filter((r) => r.level === currentLevel);

  if (currentLevel < 5 && sameLevel.length >= 3) {
    const last3 = sameLevel.slice(-3);
    if (last3.every((r) => r.pct >= 90)) {
      const target = (currentLevel + 1) as MathLevel;
      return {
        kind: "up",
        targetLevel: target,
        message: `You aced 3 quests in a row! Ready to try Level ${target}?`,
      };
    }
  }

  if (currentLevel > 1 && sameLevel.length >= 2) {
    const last2 = sameLevel.slice(-2);
    if (last2.every((r) => r.pct < 50)) {
      const target = (currentLevel - 1) as MathLevel;
      return {
        kind: "down",
        targetLevel: target,
        message: `Want to warm up on Level ${target} for a bit?`,
      };
    }
  }

  return null;
}
