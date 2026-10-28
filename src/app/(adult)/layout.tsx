import Link from "next/link";
import { AdultNav } from "@/components/layout/adult-nav";
import { signOut } from "@/features/auth/actions";
import { requireAdult } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

export default async function AdultLayout({ children }: { children: React.ReactNode }) {
  const { workspace } = await requireAdult();
  const supabase = await createClient();

  const [submissions, redemptions] = await Promise.all([
    supabase
      .from("mission_submissions")
      .select("id", { count: "exact", head: true })
      .eq("workspace_id", workspace.id)
      .eq("status", "pending"),
    supabase
      .from("reward_redemptions")
      .select("id", { count: "exact", head: true })
      .eq("workspace_id", workspace.id)
      .eq("status", "pending"),
  ]);
  const pendingCount = (submissions.count ?? 0) + (redemptions.count ?? 0);

  return (
    <div className="flex flex-1 flex-col">
      <header className="bg-sky-night text-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link href="/dashboard" className="min-w-0 font-extrabold">
            <span className="text-star" aria-hidden="true">★</span>{" "}
            <span className="truncate">{workspace.name}</span>
          </Link>
          <AdultNav pendingCount={pendingCount} />
          <div className="flex items-center gap-1">
            <Link
              href="/settings"
              className="rounded-lg px-3 py-2 text-sm font-bold text-white/80 hover:bg-white/10 hover:text-white"
            >
              Settings
            </Link>
            <form action={signOut}>
              <button className="rounded-lg px-3 py-2 text-sm font-bold text-white/80 hover:bg-white/10 hover:text-white">
                Sign out
              </button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 pb-24 pt-6 sm:px-6 md:pb-10">{children}</main>
    </div>
  );
}
