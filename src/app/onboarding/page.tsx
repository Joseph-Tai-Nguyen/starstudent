import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SiteFooter } from "@/components/layout/site-footer";
import { CreateFamilyForm } from "@/features/workspaces/forms";
import { getWorkspace, requireUser } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Set up your family" };

export default async function OnboardingPage() {
  await requireUser();
  if (await getWorkspace()) redirect("/dashboard");

  return (
    <main className="flex flex-1 flex-col items-center bg-sky-night px-4 py-10">
      <p className="mb-8 text-xl font-extrabold text-white">
        <span className="text-star" aria-hidden="true">★</span> Mission Stars
      </p>
      <div className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-xl sm:p-8">
        <h1 className="mb-1 text-2xl font-extrabold">Set up your family</h1>
        <p className="mb-6 text-ink-soft">
          You&apos;ll add children next. The parent PIN lets a grown-up leave a child&apos;s view on a shared
          device.
        </p>
        <CreateFamilyForm />
      </div>
      <SiteFooter tone="dark" className="mt-auto pt-10" />
    </main>
  );
}
