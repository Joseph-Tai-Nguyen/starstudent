import type { GameType } from "@/lib/validation";
import { getColoringPage } from "./coloring/catalog";

export const MATH_LEVEL_INFO = [
  { level: 1, name: "Explorer", ageHint: "Age 5", summary: "Counting 1–10 & adding to 10" },
  { level: 2, name: "Builder", ageHint: "Age 6", summary: "Adding & subtracting to 20, skip-counting" },
  { level: 3, name: "Rocket", ageHint: "Age 7", summary: "Place value, +/− to 100 & story problems" },
  { level: 4, name: "Comet", ageHint: "Age 8", summary: "Times tables (2, 3, 4, 5, 10) & sharing" },
  { level: 5, name: "Supernova", ageHint: "Age 9+", summary: "Mixed mental math & fractions" },
] as const;

export const GAME_TYPE_LABELS: Record<GameType, { title: string; icon: string; href: string }> = {
  math: { title: "Math Challenges", icon: "🔢", href: "/kid/games/math" },
  coloring: { title: "Colouring Studio", icon: "🎨", href: "/kid/games/coloring" },
  reading_en: { title: "English Reading", icon: "📖", href: "/kid/games/reading" },
  reading_fr: { title: "Lecture (Français)", icon: "📖", href: "/kid/games/reading" },
  writing_en: { title: "English Writing", icon: "✏️", href: "/kid/games/writing" },
  writing_fr: { title: "Écriture (Français)", icon: "✏️", href: "/kid/games/writing" },
};

/**
 * Build a trusted, server-side bonus summary shown to parents in Reviews and
 * recorded as the reason on star_ledger upon approval.
 */
export function buildBonusSummary(input: {
  gameType: GameType;
  itemKey: string;
  score: number;
  total?: number;
  level?: number;
  mode?: "practice" | "sprint" | "coloring" | "reading" | "writing";
}): string {
  if (input.gameType === "math") {
    const lvl = input.level ?? parseLevelFromKey(input.itemKey) ?? 1;
    const lvlInfo = MATH_LEVEL_INFO.find((l) => l.level === lvl) ?? MATH_LEVEL_INFO[0];
    if (input.mode === "sprint" || input.itemKey.startsWith("sprint")) {
      return `Math · Level ${lvlInfo.level} Star Sprint (${input.score} right)`;
    }
    const outOf = input.total ? ` (${input.score}/${input.total})` : ` (${input.score} right)`;
    return `Math · Level ${lvlInfo.level} Practice Quest${outOf}`;
  }

  if (input.gameType === "coloring") {
    const page = getColoringPage(input.itemKey);
    return page ? `Colouring · ${page.titleEn}` : "Colouring Studio · Artwork finished";
  }

  if (input.gameType === "reading_en" || input.gameType === "reading_fr") {
    const lvl = input.level ?? parseLevelFromKey(input.itemKey) ?? 1;
    const outOf = input.total ? ` (${input.score}/${input.total})` : ` (${input.score} right)`;
    return input.gameType === "reading_fr"
      ? `Lecture (Français) · Niveau ${lvl}${outOf}`
      : `English Reading · Level ${lvl}${outOf}`;
  }

  if (input.gameType === "writing_en" || input.gameType === "writing_fr") {
    const lvl = input.level ?? parseLevelFromKey(input.itemKey) ?? 1;
    return input.gameType === "writing_fr"
      ? `Écriture (Français) · Niveau ${lvl} (série terminée)`
      : `English Writing · Level ${lvl} (set complete)`;
  }

  return "Play & Learn · Completed round";
}

function parseLevelFromKey(itemKey: string): number | null {
  const m = /-l([1-5])$/.exec(itemKey);
  return m ? Number(m[1]) : null;
}

/** Friendly label for a saved progress item shown in "Continue where you left off". */
export function describeContinueItem(gameType: GameType, itemKey: string, progressPercent: number) {
  const base = GAME_TYPE_LABELS[gameType];
  if (gameType === "math") {
    const lvl = parseLevelFromKey(itemKey);
    const lvlName = MATH_LEVEL_INFO.find((l) => l.level === lvl)?.name;
    return {
      title: lvl ? `Math Level ${lvl}${lvlName ? ` · ${lvlName}` : ""}` : base.title,
      subtitle: `${progressPercent}% done — tap to continue`,
      icon: base.icon,
      href: lvl ? `/kid/games/math?level=${lvl}&resume=1` : base.href,
    };
  }
  if (gameType === "coloring") {
    const page = getColoringPage(itemKey);
    return {
      title: page ? `Colouring: ${page.titleEn}` : base.title,
      subtitle: "Tap to finish your artwork!",
      icon: base.icon,
      href: page ? `/kid/games/coloring/${page.id}` : base.href,
    };
  }
  if (gameType === "reading_en" || gameType === "reading_fr") {
    const lvl = parseLevelFromKey(itemKey) ?? 1;
    const isFr = gameType === "reading_fr";
    return {
      title: isFr ? `Lecture (Français) · Niveau ${lvl}` : `English Reading · Level ${lvl}`,
      subtitle: `${progressPercent}% done — tap to continue`,
      icon: base.icon,
      href: `/kid/games/reading?lang=${isFr ? "fr" : "en"}&level=${lvl}&resume=1`,
    };
  }
  if (gameType === "writing_en" || gameType === "writing_fr") {
    const lvl = parseLevelFromKey(itemKey) ?? 1;
    const isFr = gameType === "writing_fr";
    return {
      title: isFr ? `Écriture (Français) · Niveau ${lvl}` : `English Writing · Level ${lvl}`,
      subtitle: `${progressPercent}% done — tap to keep tracing`,
      icon: base.icon,
      href: `/kid/games/writing?lang=${isFr ? "fr" : "en"}&level=${lvl}`,
    };
  }
  return {
    title: base.title,
    subtitle: `${progressPercent}% done — tap to continue`,
    icon: base.icon,
    href: base.href,
  };
}
