import { GamePageGate } from "@/features/games/game-page-gate";
import { clampMathLevel, type MathLevel } from "@/features/games/math/engine";
import { MathChallenge } from "@/features/games/math/math-challenge";
import { parseMathProfile } from "@/features/games/math/profile";
import { resolveGameSettings } from "@/features/games/settings";
import { requireChildView } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Math Challenges" };

export default async function KidMathPage({ searchParams }: PageProps<"/kid/games/math">) {
  const { child } = await requireChildView();
  const sp = await searchParams;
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
      .select("item_key, status, state_json")
      .eq("child_id", child.id)
      .eq("game_type", "math")
      .limit(20),
  ]);

  const settings = resolveGameSettings(settingsRes.data);
  const rows = progressRes.data ?? [];

  const profileRow = rows.find((r) => r.item_key === "profile");
  const initialProfile = parseMathProfile(profileRow?.state_json);

  const savedQuests: Partial<Record<MathLevel, unknown>> = {};
  for (const r of rows) {
    if (r.status === "in_progress") {
      const m = /^practice-l([1-5])$/.exec(r.item_key);
      if (m) savedQuests[Number(m[1]) as MathLevel] = r.state_json;
    }
  }

  const initialLevel = clampMathLevel(
    levelParam && Number.isInteger(levelParam) ? levelParam : settings.math_level,
  );

  return (
    <GamePageGate>
      <MathChallenge
        initialLevel={initialLevel}
        initialResume={resumeParam}
        initialProfile={initialProfile}
        savedQuests={savedQuests}
        dailyBonusCap={settings.daily_bonus_cap}
      />
    </GamePageGate>
  );
}
