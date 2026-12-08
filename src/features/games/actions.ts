"use server";

import { revalidatePath } from "next/cache";
import type { Json } from "@/types/database.types";
import { requireChildView } from "@/lib/auth/session";
import { friendlyError, type ActionState } from "@/lib/errors";
import { createClient } from "@/lib/supabase/server";
import { gameCompleteSchema, gameProgressSchema, gameTimeGrantSchema } from "@/lib/validation";
import { buildBonusSummary } from "./catalog";
import type { CompleteRoundResult, GameTimeStatus } from "./settings";
import { MAX_GAME_STATE_BYTES } from "./time";

export type HeartbeatResult = { ok: true; status: GameTimeStatus } | { ok: false; error: string };
export type SaveProgressResult = { ok: true } | { ok: false; error: string };
export type CompleteRoundActionResult =
  | { ok: true; result: CompleteRoundResult }
  | { ok: false; error: string };

/**
 * Server-measured heartbeat. Never calls revalidatePath so nothing re-renders
 * every 30 seconds while a child is playing.
 */
export async function gameHeartbeatAction(): Promise<HeartbeatResult> {
  const { child } = await requireChildView();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("game_heartbeat", { p_child: child.id });
  if (error || !data) return { ok: false, error: friendlyError(error) };
  return { ok: true, status: data as unknown as GameTimeStatus };
}

/**
 * Persist compact game state (<= 64 KB) for save & resume. No revalidatePath.
 */
export async function saveGameProgressAction(input: unknown): Promise<SaveProgressResult> {
  const { child } = await requireChildView();
  const parsed = gameProgressSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: friendlyError({ message: "invalid_game_settings" }) };

  const serialized = JSON.stringify(parsed.data.state);
  if (new TextEncoder().encode(serialized).byteLength > MAX_GAME_STATE_BYTES) {
    return { ok: false, error: friendlyError({ message: "state_too_large" }) };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("save_game_progress", {
    p_child: child.id,
    p_game_type: parsed.data.gameType,
    p_item_key: parsed.data.itemKey,
    p_state: parsed.data.state as Json,
    p_percent: parsed.data.progressPercent,
  });
  if (error) return { ok: false, error: friendlyError(error) };
  return { ok: true };
}

/**
 * Mark an in-progress round complete and (if under today's cap) queue a pending
 * bonus star request for an adult to approve in Reviews.
 */
export async function completeGameRoundAction(input: unknown): Promise<CompleteRoundActionResult> {
  const { child } = await requireChildView();
  const parsed = gameCompleteSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: friendlyError({ message: "invalid_game_settings" }) };

  const serialized = JSON.stringify(parsed.data.state);
  if (new TextEncoder().encode(serialized).byteLength > MAX_GAME_STATE_BYTES) {
    return { ok: false, error: friendlyError({ message: "state_too_large" }) };
  }

  const summary = buildBonusSummary({
    gameType: parsed.data.gameType,
    itemKey: parsed.data.itemKey,
    score: parsed.data.score,
    total: parsed.data.total,
    level: parsed.data.level,
    mode: parsed.data.mode,
  });

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("complete_game_round", {
    p_child: child.id,
    p_game_type: parsed.data.gameType,
    p_item_key: parsed.data.itemKey,
    p_state: parsed.data.state as Json,
    p_score: parsed.data.score,
    p_summary: summary,
  });
  if (error || !data) return { ok: false, error: friendlyError(error) };

  revalidatePath("/kid/games");
  return { ok: true, result: data as unknown as CompleteRoundResult };
}

export type GrantTimeActionState = ActionState & {
  status?: GameTimeStatus;
};

/**
 * Parent enters their PIN directly on the "Time's up" screen to grant extra
 * play minutes for today without leaving child view.
 */
export async function grantGameTimeAction(
  _prev: GrantTimeActionState,
  formData: FormData,
): Promise<GrantTimeActionState> {
  const { child } = await requireChildView();
  const parsed = gameTimeGrantSchema.safeParse({
    pin: String(formData.get("pin") ?? ""),
    minutes: formData.get("minutes") ?? 15,
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Enter the 4–6 digit parent PIN." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("grant_game_time", {
    p_child: child.id,
    p_parent_pin: parsed.data.pin,
    p_minutes: parsed.data.minutes,
  });
  if (error || !data) return { error: friendlyError(error) };

  const res = data as {
    granted: boolean;
    locked_until?: string | null;
    no_pin?: boolean;
    status?: GameTimeStatus;
  };
  if (res.no_pin) {
    return { error: "No parent PIN is set. Leave child view to set a PIN in Settings." };
  }
  if (res.locked_until) {
    return { error: "Too many tries. Please wait a few minutes and try again." };
  }
  if (!res.granted) {
    return { error: "That PIN isn't right." };
  }

  revalidatePath("/kid/games", "layout");
  return {
    ok: true,
    message: `Added ${parsed.data.minutes} more minutes!`,
    status: res.status,
  };
}
