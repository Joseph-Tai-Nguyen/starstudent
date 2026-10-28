import type { Metadata } from "next";
import { SignInForm } from "@/features/auth/forms";
import { safeNextPath } from "@/lib/auth/redirects";

export const metadata: Metadata = { title: "Sign in" };

export default async function SignInPage({ searchParams }: PageProps<"/sign-in">) {
  const params = await searchParams;
  const next = typeof params.next === "string" ? safeNextPath(params.next) : undefined;
  return (
    <>
      <h1 className="mb-1 text-2xl font-extrabold">Welcome back</h1>
      <p className="mb-6 text-ink-soft">Sign in to manage your family&apos;s missions.</p>
      <SignInForm next={next} linkError={params.error === "link"} />
    </>
  );
}
