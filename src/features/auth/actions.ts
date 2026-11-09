"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { clearChildView, requireAdult } from "@/lib/auth/session";
import { safeNextPath } from "@/lib/auth/redirects";
import type { ActionState } from "@/lib/errors";
import { changePasswordSchema, fieldErrors, signInSchema, signUpSchema } from "@/lib/validation";

// The app has no email provider (Vercel Hobby, no SMTP), so no flow here may
// depend on the user receiving an email: no confirmation links, no reset links.

export async function signIn(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = signInSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) {
    // Only reachable if "Confirm email" is switched on in Supabase, which it
    // shouldn't be while the app can't send email (see docs/deployment.md).
    if (error.code === "email_not_confirmed") {
      return { error: "This account hasn't been activated yet. Please contact us for help." };
    }
    // Same message for unknown email and wrong password.
    return { error: "That email and password don't match." };
  }
  redirect(safeNextPath(formData.get("next"), "/dashboard"));
}

export async function signUp(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = signUpSchema.safeParse({
    displayName: formData.get("displayName"),
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: { data: { display_name: parsed.data.displayName } },
  });
  if (error) {
    if (error.code === "weak_password") return { fieldErrors: { password: [error.message] } };
    if (error.code === "over_request_rate_limit" || error.code === "over_email_send_rate_limit") {
      return { error: "Too many sign-up attempts recently. Please wait a few minutes and try again." };
    }
    return { error: "We couldn't create that account. Please check your details and try again." };
  }
  if (!data.session) {
    // No session means Supabase still requires email confirmation, which can't
    // work without an email provider. Don't promise an email that won't arrive.
    return {
      ok: true,
      message:
        "Your account was created. Remember your password: the system can't send emails to reset it. You can only change your password after you sign in successfully.",
    };
  }
  redirect("/onboarding?welcome=1");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  await clearChildView();
  redirect("/sign-in");
}

/** Signed-in password change. Re-checks the current password first. */
export async function changePassword(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const { user } = await requireAdult();
  const parsed = changePasswordSchema.safeParse({
    current: formData.get("current"),
    password: formData.get("password"),
    confirm: formData.get("confirm"),
  });
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };
  if (!user.email) return { error: "We couldn't verify your account. Please sign out and sign in again." };

  const supabase = await createClient();
  const { error: verifyError } = await supabase.auth.signInWithPassword({
    email: user.email,
    password: parsed.data.current,
  });
  if (verifyError) return { fieldErrors: { current: ["That isn't your current password."] } };

  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) {
    if (error.code === "same_password") return { fieldErrors: { password: ["Choose a different password."] } };
    if (error.code === "weak_password") return { fieldErrors: { password: [error.message] } };
    return { error: "We couldn't update your password. Please try again." };
  }
  return { ok: true, message: "Password updated. Use your new password next time you sign in." };
}
