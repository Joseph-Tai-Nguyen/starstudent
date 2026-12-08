import Link from "next/link";
import { AdultNav } from "@/components/layout/adult-nav";
import { SiteFooter } from "@/components/layout/site-footer";
import { signOut } from "@/features/auth/actions";
import { requireAdult } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

export default async function AdultLayout({ children }: { children: React.ReactNode }) {
  const { workspace } = await requireAdult();
  const supabase = await createClient();

  const [submissions, redemptions, gameBonuses] = await Promise.all([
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
    supabase
      .from("game_bonus_requests")
      .select("id", { count: "exact", head: true })
      .eq("workspace_id", workspace.id)
      .eq("status", "pending"),
  ]);
  const pendingCount = (submissions.count ?? 0) + (redemptions.count ?? 0) + (gameBonuses.count ?? 0);

  return (
    <div className="flex flex-1 flex-col">
      <header className="bg-sky-night text-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link href="/dashboard" className="flex min-w-0 items-center gap-1 font-extrabold">
            <span className="text-star" aria-hidden="true">★</span>
            <span className="truncate">{workspace.name}</span>
          </Link>
          <AdultNav pendingCount={pendingCount} />
          <div className="flex shrink-0 items-center gap-1">
            <Link
              href="/guide"
              aria-label="How to use Mission Stars"
              title="How to use"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/30 text-sm font-black text-white/80 hover:bg-white/10 hover:text-white"
            >
              ?
            </Link>
            <Link
              href="/settings"
              className="whitespace-nowrap rounded-lg px-2 py-2 text-sm font-bold text-white/80 hover:bg-white/10 hover:text-white sm:px-3"
            >
              Settings
            </Link>
            <form action={signOut}>
              <button className="whitespace-nowrap rounded-lg px-2 py-2 text-sm font-bold text-white/80 hover:bg-white/10 hover:text-white sm:px-3">
                Sign out
              </button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 pb-6 pt-6 sm:px-6">{children}</main>
      {/* Extra bottom padding on phones keeps the footer above the fixed tab bar. */}
      <SiteFooter className="pb-24 md:pb-6" />
    </div>
  );
}
