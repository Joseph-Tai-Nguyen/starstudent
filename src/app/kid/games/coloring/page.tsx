import { ColoringGallery, type ColoringProgressSummary } from "@/features/games/coloring/coloring-gallery";
import { GamePageGate } from "@/features/games/game-page-gate";
import { requireChildView } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Colouring Studio" };

export default async function KidColoringGalleryPage() {
  const { child } = await requireChildView();
  const supabase = await createClient();

  const { data: rows } = await supabase
    .from("child_game_progress")
    .select("item_key, status, progress_percent, completions_count")
    .eq("child_id", child.id)
    .eq("game_type", "coloring")
    .limit(50);

  const progressByPage: Record<string, ColoringProgressSummary> = {};
  for (const r of rows ?? []) {
    progressByPage[r.item_key] = {
      status: r.status,
      progress_percent: r.progress_percent,
      completions_count: r.completions_count,
    };
  }

  return (
    <GamePageGate>
      <ColoringGallery progressByPage={progressByPage} />
    </GamePageGate>
  );
}
