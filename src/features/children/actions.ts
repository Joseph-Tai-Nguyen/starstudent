"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { requireAdult, setChildView } from "@/lib/auth/session";
import { friendlyError, type ActionState } from "@/lib/errors";
import { adjustmentSchema, childSchema, fieldErrors } from "@/lib/validation";

const idSchema = z.uuid();

function readChild(formData: FormData) {
  return childSchema.safeParse({
    displayName: formData.get("displayName"),
    avatar: formData.get("avatar"),
    color: formData.get("color"),
  });
}

export async function createChild(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const { workspace } = await requireAdult();
  const parsed = readChild(formData);
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };

  const supabase = await createClient();
  const { error } = await supabase.from("child_profiles").insert({
    workspace_id: workspace.id,
    display_name: parsed.data.displayName,
    avatar: parsed.data.avatar,
    color: parsed.data.color,
  });
  if (error) return { error: friendlyError(error) };
  revalidatePath("/children");
  return { ok: true, message: `${parsed.data.displayName} was added.` };
}

export async function updateChild(childId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  const { workspace } = await requireAdult();
  if (!idSchema.safeParse(childId).success) return { error: friendlyError({ message: "not_found" }) };
  const parsed = readChild(formData);
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };

  const supabase = await createClient();
  const { error } = await supabase
    .from("child_profiles")
    .update({ display_name: parsed.data.displayName, avatar: parsed.data.avatar, color: parsed.data.color })
    .eq("id", childId)
    .eq("workspace_id", workspace.id);
  if (error) return { error: friendlyError(error) };
  revalidatePath("/children", "layout");
  return { ok: true, message: "Profile saved." };
}

export async function archiveChild(childId: string) {
  const { workspace } = await requireAdult();
  if (!idSchema.safeParse(childId).success) return;
  const supabase = await createClient();
  await supabase
    .from("child_profiles")
    .update({ archived_at: new Date().toISOString() })
    .eq("id", childId)
    .eq("workspace_id", workspace.id);
  revalidatePath("/children", "layout");
  redirect("/children");
}

export async function restoreChild(childId: string) {
  const { workspace } = await requireAdult();
  if (!idSchema.safeParse(childId).success) return;
  const supabase = await createClient();
  await supabase
    .from("child_profiles")
    .update({ archived_at: null })
    .eq("id", childId)
    .eq("workspace_id", workspace.id);
  revalidatePath("/children", "layout");
}

/** Lock this device into a child's view. Leaving it requires the parent PIN. */
export async function startChildView(childId: string) {
  const { workspace } = await requireAdult();
  if (!idSchema.safeParse(childId).success) return;
  const supabase = await createClient();
  const { data } = await supabase
    .from("child_profiles")
    .select("id")
    .eq("id", childId)
    .eq("workspace_id", workspace.id)
    .is("archived_at", null)
    .maybeSingle();
  if (!data) return;
  await setChildView(data.id);
  redirect("/kid");
}

export async function adjustStars(childId: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireAdult();
  if (!idSchema.safeParse(childId).success) return { error: friendlyError({ message: "not_found" }) };
  const sign = formData.get("direction") === "remove" ? -1 : 1;
  const raw = Number(formData.get("amount"));
  const parsed = adjustmentSchema.safeParse({
    amount: Number.isFinite(raw) ? Math.abs(raw) * sign : formData.get("amount"),
    reason: formData.get("reason"),
  });
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };

  const supabase = await createClient();
  const { error } = await supabase.rpc("adjust_stars", {
    p_child: childId,
    p_amount: parsed.data.amount,
    p_reason: parsed.data.reason,
  });
  if (error) return { error: friendlyError(error) };
  revalidatePath(`/children/${childId}`);
  return { ok: true, message: sign > 0 ? "Stars added." : "Stars removed." };
}
