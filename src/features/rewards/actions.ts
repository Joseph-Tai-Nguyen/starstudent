"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { requireAdult } from "@/lib/auth/session";
import { friendlyError, type ActionState } from "@/lib/errors";
import { fieldErrors, rewardSchema } from "@/lib/validation";

function readReward(formData: FormData) {
  return rewardSchema.safeParse({
    title: formData.get("title"),
    description: formData.get("description") ?? "",
    starCost: formData.get("starCost"),
    requiresApproval: formData.get("requiresApproval") === "on",
  });
}

export async function createReward(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const { workspace } = await requireAdult();
  const parsed = readReward(formData);
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };

  const supabase = await createClient();
  const { error } = await supabase.from("rewards").insert({
    workspace_id: workspace.id,
    title: parsed.data.title,
    description: parsed.data.description,
    star_cost: parsed.data.starCost,
    requires_approval: parsed.data.requiresApproval,
  });
  if (error) return { error: friendlyError(error) };
  revalidatePath("/rewards");
  return { ok: true, message: "Reward added." };
}

export async function updateReward(rewardId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  const { workspace } = await requireAdult();
  if (!z.uuid().safeParse(rewardId).success) return { error: friendlyError({ message: "not_found" }) };
  const parsed = readReward(formData);
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };

  const supabase = await createClient();
  const { error } = await supabase
    .from("rewards")
    .update({
      title: parsed.data.title,
      description: parsed.data.description,
      star_cost: parsed.data.starCost,
      requires_approval: parsed.data.requiresApproval,
    })
    .eq("id", rewardId)
    .eq("workspace_id", workspace.id);
  if (error) return { error: friendlyError(error) };
  revalidatePath("/rewards");
  return { ok: true, message: "Reward saved." };
}

export async function setRewardActive(rewardId: string, isActive: boolean) {
  const { workspace } = await requireAdult();
  if (!z.uuid().safeParse(rewardId).success) return;
  const supabase = await createClient();
  await supabase.from("rewards").update({ is_active: isActive }).eq("id", rewardId).eq("workspace_id", workspace.id);
  revalidatePath("/rewards");
}

export async function archiveReward(rewardId: string) {
  const { workspace } = await requireAdult();
  if (!z.uuid().safeParse(rewardId).success) return;
  const supabase = await createClient();
  await supabase
    .from("rewards")
    .update({ archived_at: new Date().toISOString(), is_active: false })
    .eq("id", rewardId)
    .eq("workspace_id", workspace.id);
  revalidatePath("/rewards");
}
