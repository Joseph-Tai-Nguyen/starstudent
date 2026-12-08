import Link from "next/link";
import { ChildAvatar } from "@/components/child-avatar";
import { StarCount } from "@/components/ui/misc";
import { KidNav } from "@/features/kid/kid-nav";
import { requireChildView } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "My missions" };

export default async function KidLayout({ children }: { children: React.ReactNode }) {
  const { child } = await requireChildView();
  const supabase = await createClient();
  const { data: balance } = await supabase.from("child_balances").select("balance").eq("child_id", child.id).maybeSingle();

  return (
    <div className="safe-area-inset flex flex-1 flex-col bg-gradient-to-b from-sky-night to-sky-dusk">
      <header className="mx-auto flex w-full max-w-5xl items-center gap-3 px-4 pt-5 text-white">
        <ChildAvatar avatar={child.avatar} color={child.color} size="lg" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-2xl font-black">Hi, {child.display_name}!</p>
          <StarCount value={balance?.balance ?? 0} label={`You have ${balance?.balance ?? 0} stars`} />
        </div>
        <Link
          href="/kid/exit"
          className="kid-touch rounded-xl px-3 py-2 text-sm font-bold text-white/75 hover:bg-white/10 hover:text-white"
        >
          Grown-ups
        </Link>
      </header>
      <KidNav />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-5">{children}</main>
    </div>
  );
}
