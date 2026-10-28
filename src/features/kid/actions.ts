"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { clearChildView, requireChildView } from "@/lib/auth/session";
import { friendlyError, type ActionState } from "@/lib/errors";

// Every action here acts only for the child selected by the adult (from the
// httpOnly cookie), never for a child id supplied by the browser.

export async function submitMission(assignmentId: string, _prev: ActionState): Promise<ActionState> {
  const { child } = await requireChildView();
  if (!z.uuid().safeParse(assignmentId).success) return { error: friendlyError({ message: "not_found" }) };

  const supabase = await createClient();
  const { data: assignment } = await supabase
    .from("mission_assignments")
    .select("id")
    .eq("id", assignmentId)
    .eq("child_id", child.id)
    .maybeSingle();
  if (!assignment) return { error: friendlyError({ message: "not_found" }) };

  const { error } = await supabase.rpc("submit_assignment", { p_assignment: assignment.id });
  if (error) return { error: friendlyError(error) };
  revalidatePath("/kid");
  return { ok: true, message: "Sent! A grown-up will check it soon." };
}

export async function requestReward(rewardId: string, _prev: ActionState): Promise<ActionState> {
  const { child } = await requireChildView();
  if (!z.uuid().safeParse(rewardId).success) return { error: friendlyError({ message: "not_found" }) };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("request_redemption", { p_reward: rewardId, p_child: child.id });
  if (error) return { error: friendlyError(error) };
  revalidatePath("/kid", "layout");
  const status = (data as { status: string }).status;
  return {
    ok: true,
    message: status === "approved" ? "It's yours! Enjoy 🎉" : "Request sent! A grown-up will take a look.",
  };
}

export async function cancelRequest(redemptionId: string) {
  const { child } = await requireChildView();
  if (!z.uuid().safeParse(redemptionId).success) return;
  const supabase = await createClient();
  const { data } = await supabase
    .from("reward_redemptions")
    .select("id")
    .eq("id", redemptionId)
    .eq("child_id", child.id)
    .eq("status", "pending")
    .maybeSingle();
  if (data) await supabase.rpc("cancel_redemption", { p_redemption: data.id });
  revalidatePath("/kid", "layout");
}

export async function exitChildView(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const { workspace } = await requireChildView();
  const pin = String(formData.get("pin") ?? "");
  if (!/^\d{4,6}$/.test(pin)) return { error: "Enter the 4–6 digit parent PIN." };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("verify_parent_pin", { p_workspace: workspace.id, p_parent_pin: pin });
  if (error) return { error: friendlyError(error) };

  const result = data as { ok: boolean; locked_until: string | null; no_pin?: boolean };
  if (result.no_pin) {
    // No PIN configured (should not happen after onboarding): let the adult out.
    await clearChildView();
    redirect("/settings");
  }
  if (result.locked_until) return { error: "Too many tries. Please wait a few minutes and try again." };
  if (!result.ok) return { error: "That PIN isn't right." };

  await clearChildView();
  redirect("/dashboard");
}
