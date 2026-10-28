import type { Metadata } from "next";
import { UpdatePasswordForm } from "@/features/auth/forms";
import { requireUser } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Choose a new password" };

export default async function UpdatePasswordPage() {
  // Reached from the recovery email link, which signs the user in first.
  await requireUser();
  return (
    <>
      <h1 className="mb-1 text-2xl font-extrabold">Choose a new password</h1>
      <p className="mb-6 text-ink-soft">You&apos;ll stay signed in after updating it.</p>
      <UpdatePasswordForm />
    </>
  );
}
