import Link from "next/link";
import { ChildAvatar } from "@/components/child-avatar";
import { StarCount } from "@/components/ui/misc";
import { requireChildView } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "My missions" };

export default async function KidLayout({ children }: { children: React.ReactNode }) {
  const { child } = await requireChildView();
  const supabase = await createClient();
  const { data: balance } = await supabase.from("child_balances").select("balance").eq("child_id", child.id).maybeSingle();

  return (
    <div className="flex flex-1 flex-col bg-gradient-to-b from-sky-night to-sky-dusk">
      <header className="mx-auto flex w-full max-w-3xl items-center gap-3 px-4 pt-5 text-white">
        <ChildAvatar avatar={child.avatar} color={child.color} size="lg" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-2xl font-black">Hi, {child.display_name}!</p>
          <StarCount value={balance?.balance ?? 0} label={`You have ${balance?.balance ?? 0} stars`} />
        </div>
        <Link
          href="/kid/exit"
          className="rounded-xl px-3 py-2 text-sm font-bold text-white/70 hover:bg-white/10 hover:text-white"
        >
          Grown-ups
        </Link>
      </header>
      <nav aria-label="Child" className="mx-auto mt-5 flex w-full max-w-3xl gap-2 px-4">
        <Link href="/kid" className="flex-1 rounded-2xl bg-white/15 py-3 text-center text-lg font-extrabold text-white hover:bg-white/25">
          🗺️ Missions
        </Link>
        <Link href="/kid/rewards" className="flex-1 rounded-2xl bg-white/15 py-3 text-center text-lg font-extrabold text-white hover:bg-white/25">
          🎁 Rewards
        </Link>
      </nav>
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-5">{children}</main>
    </div>
  );
}
