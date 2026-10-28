"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { requireAdult } from "@/lib/auth/session";
import { friendlyError, type ActionState } from "@/lib/errors";
import { fieldErrors, reviewSchema } from "@/lib/validation";

export async function reviewSubmission(
  submissionId: string,
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireAdult();
  if (!z.uuid().safeParse(submissionId).success) return { error: friendlyError({ message: "not_found" }) };
  const approve = formData.get("decision") === "approve";

  const parsed = reviewSchema.safeParse({
    stars: approve ? formData.get("stars") : 0,
    feedback: formData.get("feedback") ?? "",
  });
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("review_submission", {
    p_submission: submissionId,
    p_approve: approve,
    p_stars: parsed.data.stars,
    p_feedback: parsed.data.feedback,
  });
  if (error) return { error: friendlyError(error) };

  revalidatePath("/", "layout");
  const result = data as { status: string; already_reviewed: boolean; stars: number };
  if (result.already_reviewed) return { ok: true, message: "This was already reviewed — no extra stars were added." };
  return {
    ok: true,
    message: approve ? `Approved with ${result.stars} ${result.stars === 1 ? "star" : "stars"}.` : "Sent back to try again.",
  };
}

export async function reviewRedemption(
  redemptionId: string,
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireAdult();
  if (!z.uuid().safeParse(redemptionId).success) return { error: friendlyError({ message: "not_found" }) };
  const approve = formData.get("decision") === "approve";
  const note = String(formData.get("note") ?? "").trim();
  if (note.length > 300) return { fieldErrors: { note: ["Keep the note under 300 characters."] } };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("review_redemption", {
    p_redemption: redemptionId,
    p_approve: approve,
    p_note: note || undefined,
  });
  if (error) return { error: friendlyError(error) };

  revalidatePath("/", "layout");
  const result = data as { status: string; already_reviewed: boolean };
  if (result.already_reviewed) return { ok: true, message: "This request was already handled." };
  return { ok: true, message: approve ? "Reward approved — stars spent." : "Request declined." };
}
