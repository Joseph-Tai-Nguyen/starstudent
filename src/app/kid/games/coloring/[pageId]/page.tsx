import { notFound } from "next/navigation";
import { getColoringPage } from "@/features/games/coloring/catalog";
import { ColoringStudio } from "@/features/games/coloring/coloring-studio";
import { GamePageGate } from "@/features/games/game-page-gate";
import { resolveGameSettings } from "@/features/games/settings";
import { requireChildView } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Colouring" };

export default async function KidColoringPage({ params }: PageProps<"/kid/games/coloring/[pageId]">) {
  const { child } = await requireChildView();
  const { pageId } = await params;
  const page = getColoringPage(pageId);
  if (!page) notFound();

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
      .select("state_json")
      .eq("child_id", child.id)
      .eq("game_type", "coloring")
      .eq("item_key", page.id)
      .maybeSingle(),
  ]);

  const settings = resolveGameSettings(settingsRes.data);

  return (
    <GamePageGate>
      <ColoringStudio
        page={page}
        initialState={progressRes.data?.state_json ?? null}
        dailyBonusCap={settings.daily_bonus_cap}
      />
    </GamePageGate>
  );
}
