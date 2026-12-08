import { GamePageGate } from "@/features/games/game-page-gate";
import {
  clampReadingLevel,
  type LiteracyLang,
  type ReadingLevel,
} from "@/features/games/literacy/datasets/types";
import { ReadingGame } from "@/features/games/literacy/reading-game";
import { resolveGameSettings } from "@/features/games/settings";
import { requireChildView } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Reading Challenges" };

export default async function KidReadingPage({ searchParams }: PageProps<"/kid/games/reading">) {
  const { child } = await requireChildView();
  const sp = await searchParams;
  const langParam = sp.lang === "fr" ? "fr" : sp.lang === "en" ? "en" : null;
  const levelParam = typeof sp.level === "string" ? Number(sp.level) : null;
  const resumeParam = sp.resume === "1";

  const supabase = await createClient();
  const [settingsRes, progressRes] = await Promise.all([
    supabase
      .from("child_game_settings")
      .select(
        "daily_limit_minutes, weekend_limit_minutes, bonus_star_value, daily_bonus_cap, preferred_language, math_level, reading_level",
      )
      .eq("child_id", child.id)
      .maybeSingle(),
    supabase
      .from("child_game_progress")
      .select("game_type, item_key, status, state_json")
      .eq("child_id", child.id)
      .in("game_type", ["reading_en", "reading_fr"])
      .limit(20),
  ]);

  const settings = resolveGameSettings(settingsRes.data);

  const initialLang: LiteracyLang =
    settings.preferred_language === "fr"
      ? "fr"
      : settings.preferred_language === "en"
        ? "en"
        : langParam ?? "en";

  const initialLevel = clampReadingLevel(
    levelParam && Number.isInteger(levelParam) ? levelParam : settings.reading_level,
  );

  const savedRounds: Partial<Record<`${LiteracyLang}-${ReadingLevel}`, unknown>> = {};
  for (const r of progressRes.data ?? []) {
    if (r.status !== "in_progress") continue;
    const m = /^round-l([1-3])$/.exec(r.item_key);
    if (!m) continue;
    const l: LiteracyLang = r.game_type === "reading_fr" ? "fr" : "en";
    const lvl = Number(m[1]) as ReadingLevel;
    savedRounds[`${l}-${lvl}`] = r.state_json;
  }

  return (
    <GamePageGate>
      <ReadingGame
        preferredLanguage={settings.preferred_language}
        initialLang={initialLang}
        initialLevel={initialLevel}
        initialResume={resumeParam}
        savedRounds={savedRounds}
        dailyBonusCap={settings.daily_bonus_cap}
      />
    </GamePageGate>
  );
}
