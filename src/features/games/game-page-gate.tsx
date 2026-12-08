import type { ReactNode } from "react";
import { requireChildView } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import type { GameTimeStatus } from "./settings";
import { TimesUpScreen } from "./times-up";

/**
 * Server-side lock gate used on EVERY /kid/games/* page (not just the layout,
 * because layouts do not re-render on client navigation). Ensures a page reload
 * or direct URL cannot bypass the daily time limit.
 */
export async function GamePageGate({ children }: { children: ReactNode }) {
  const { child } = await requireChildView();
  const supabase = await createClient();
  const { data } = await supabase.rpc("game_time_status", { p_child: child.id });
  const status = data as GameTimeStatus | null;

  if (status?.locked) {
    return <TimesUpScreen childName={child.display_name} />;
  }

  return <>{children}</>;
}
