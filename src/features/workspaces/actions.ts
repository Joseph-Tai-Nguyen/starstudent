"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getWorkspace, requireAdult, requireUser } from "@/lib/auth/session";
import { friendlyError, type ActionState } from "@/lib/errors";
import { familySchema, familySettingsSchema, fieldErrors, pinChangeSchema } from "@/lib/validation";

export async function createFamily(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireUser();
  if (await getWorkspace()) redirect("/dashboard");

  const parsed = familySchema.safeParse({
    name: formData.get("name"),
    timezone: formData.get("timezone"),
    pin: formData.get("pin"),
    pinConfirm: formData.get("pinConfirm"),
  });
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };

  const supabase = await createClient();
  const { error } = await supabase.rpc("create_family", {
    p_name: parsed.data.name,
    p_timezone: parsed.data.timezone,
    p_parent_pin: parsed.data.pin,
  });
  if (error) return { error: friendlyError(error) };
  redirect("/children?welcome=1");
}

export async function updateFamilySettings(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const { workspace } = await requireAdult();
  if (workspace.role !== "owner") return { error: "Only the family owner can change these settings." };

  const parsed = familySettingsSchema.safeParse({
    name: formData.get("name"),
    timezone: formData.get("timezone"),
  });
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };

  const supabase = await createClient();
  const { error } = await supabase
    .from("workspaces")
    .update({ name: parsed.data.name, timezone: parsed.data.timezone })
    .eq("id", workspace.id);
  if (error) return { error: friendlyError(error) };
  revalidatePath("/", "layout");
  return { ok: true, message: "Family settings saved." };
}

export async function changeParentPin(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const { workspace } = await requireAdult();
  const parsed = pinChangeSchema.safeParse({ pin: formData.get("pin"), pinConfirm: formData.get("pinConfirm") });
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };

  const supabase = await createClient();
  const { error } = await supabase.rpc("set_parent_pin", { p_workspace: workspace.id, p_parent_pin: parsed.data.pin });
  if (error) return { error: friendlyError(error) };
  return { ok: true, message: "Parent PIN updated." };
}

export async function updateDisplayName(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const { user } = await requireAdult();
  const name = String(formData.get("displayName") ?? "").trim();
  if (!name || name.length > 80) return { fieldErrors: { displayName: ["Enter a name up to 80 characters."] } };

  const supabase = await createClient();
  const { error } = await supabase.from("profiles").update({ display_name: name }).eq("id", user.id);
  if (error) return { error: friendlyError(error) };
  return { ok: true, message: "Name saved." };
}
