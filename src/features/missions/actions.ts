"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { requireAdult } from "@/lib/auth/session";
import { todayInTimeZone } from "@/lib/dates";
import { friendlyError, type ActionState } from "@/lib/errors";
import { fieldErrors, missionSchema } from "@/lib/validation";

export async function saveMission(
  missionId: string | null,
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const { workspace } = await requireAdult();
  if (missionId && !z.uuid().safeParse(missionId).success) return { error: friendlyError({ message: "not_found" }) };

  const parsed = missionSchema.safeParse({
    title: formData.get("title"),
    description: formData.get("description") ?? "",
    starValue: formData.get("starValue"),
    recurrence: formData.get("recurrence"),
    weekdays: formData.getAll("weekdays"),
    startOn: formData.get("startOn"),
    endOn: formData.get("endOn") ?? "",
    isActive: formData.get("isActive") === "on",
    childIds: formData.getAll("childIds"),
  });
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };
  const m = parsed.data;

  // New missions can't start in the past: assignments are never back-dated.
  if (!missionId && m.startOn < todayInTimeZone(workspace.timezone)) {
    return { fieldErrors: { startOn: ["Choose today or a future date."] } };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("save_mission", {
    p_workspace: workspace.id,
    p_mission: missionId ?? undefined,
    p_title: m.title,
    p_description: m.description,
    p_star_value: m.starValue,
    p_recurrence: m.recurrence,
    p_weekdays: m.recurrence === "weekly" ? m.weekdays : [],
    p_start_on: m.startOn,
    p_end_on: m.recurrence === "once" || !m.endOn ? undefined : m.endOn,
    p_is_active: m.isActive,
    p_child_ids: m.childIds,
  });
  if (error) return { error: friendlyError(error) };

  revalidatePath("/missions");
  redirect("/missions");
}

export async function archiveMission(missionId: string) {
  await requireAdult();
  if (!z.uuid().safeParse(missionId).success) return;
  const supabase = await createClient();
  await supabase.rpc("archive_mission", { p_mission: missionId });
  revalidatePath("/missions");
  redirect("/missions");
}
