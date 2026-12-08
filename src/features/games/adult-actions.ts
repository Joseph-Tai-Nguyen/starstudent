"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdult } from "@/lib/auth/session";
import { friendlyError, type ActionState } from "@/lib/errors";
import { createClient } from "@/lib/supabase/server";
import { fieldErrors, gameSettingsSchema } from "@/lib/validation";

const idSchema = z.uuid();

export async function saveGameSettings(
  childId: string,
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireAdult();
  if (!idSchema.safeParse(childId).success) return { error: friendlyError({ message: "not_found" }) };

  const parsed = gameSettingsSchema.safeParse({
    dailyLimitMinutes: formData.get("dailyLimitMinutes"),
    weekendLimitMinutes: formData.get("weekendLimitMinutes"),
    bonusStarValue: formData.get("bonusStarValue"),
    dailyBonusCap: formData.get("dailyBonusCap"),
    preferredLanguage: formData.get("preferredLanguage"),
    mathLevel: formData.get("mathLevel"),
    readingLevel: formData.get("readingLevel") ?? 1,
  });
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };

  const supabase = await createClient();
  const { error } = await supabase.rpc("save_child_game_settings", {
    p_child: childId,
    p_daily_limit_minutes: parsed.data.dailyLimitMinutes ?? undefined,
    p_weekend_limit_minutes: parsed.data.weekendLimitMinutes ?? undefined,
    p_bonus_star_value: parsed.data.bonusStarValue,
    p_daily_bonus_cap: parsed.data.dailyBonusCap,
    p_preferred_language: parsed.data.preferredLanguage,
    p_math_level: parsed.data.mathLevel,
    p_reading_level: parsed.data.readingLevel,
  });
  if (error) return { error: friendlyError(error) };

  revalidatePath(`/children/${childId}`);
  revalidatePath("/kid/games", "layout");
  return { ok: true, message: "Play & Learn settings saved." };
}

export async function resetGameTimeToday(childId: string) {
  await requireAdult();
  if (!idSchema.safeParse(childId).success) return;

  const supabase = await createClient();
  await supabase.rpc("reset_game_time_today", { p_child: childId });
  revalidatePath(`/children/${childId}`);
  revalidatePath("/kid/games", "layout");
}
