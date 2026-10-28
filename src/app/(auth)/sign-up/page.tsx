import type { Metadata } from "next";
import { SignUpForm } from "@/features/auth/forms";

export const metadata: Metadata = { title: "Create account" };

export default function SignUpPage() {
  return (
    <>
      <h1 className="mb-1 text-2xl font-extrabold">Create your account</h1>
      <p className="mb-6 text-ink-soft">
        For parents and guardians. Children get a profile you manage — no email needed.
      </p>
      <SignUpForm />
    </>
  );
}
