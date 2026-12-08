import { GameTimeProvider } from "@/features/games/time-guard";
import type { GameTimeStatus } from "@/features/games/settings";
import { requireChildView } from "@/lib/auth/session";
import { todayInTimeZone } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Play & Learn" };

export default async function KidGamesLayout({ children }: { children: React.ReactNode }) {
  const { workspace, child } = await requireChildView();
  const supabase = await createClient();
  const { data } = await supabase.rpc("game_time_status", { p_child: child.id });

  const fallback: GameTimeStatus = {
    usage_date: todayInTimeZone(workspace.timezone),
    is_weekend: false,
    seconds_used: 0,
    base_limit_minutes: 30,
    bonus_minutes: 0,
    limit_seconds: 1800,
    remaining_seconds: 1800,
    locked: false,
  };

  const initialStatus = (data as GameTimeStatus | null) ?? fallback;

  return (
    <GameTimeProvider initialStatus={initialStatus} childName={child.display_name}>
      {children}
    </GameTimeProvider>
  );
}
