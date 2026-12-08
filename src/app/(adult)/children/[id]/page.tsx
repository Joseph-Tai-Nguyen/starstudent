import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { ChildAvatar } from "@/components/child-avatar";
import { buttonClasses } from "@/components/ui/button";
import { Card, EmptyState, StarCount } from "@/components/ui/misc";
import { archiveChild, startChildView } from "@/features/children/actions";
import { AdjustStarsForm, ChildForm } from "@/features/children/forms";
import { resetGameTimeToday } from "@/features/games/adult-actions";
import { GameSettingsForm } from "@/features/games/adult-settings-form";
import { resolveGameSettings } from "@/features/games/settings";
import { formatPlayedMinutes } from "@/features/games/time";
import { requireAdult } from "@/lib/auth/session";
import { addDays, formatDateTime, todayInTimeZone } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Child profile" };

const PAGE_SIZE = 20;
const ENTRY_LABELS: Record<string, string> = {
  earn: "Mission",
  game_bonus: "Play & Learn",
  spend: "Reward",
  adjustment: "Adjustment",
  reversal: "Correction",
};

export default async function ChildDetailPage({ params, searchParams }: PageProps<"/children/[id]">) {
  const { workspace } = await requireAdult();
  const { id } = await params;
  const { page: pageParam } = await searchParams;
  if (!z.uuid().safeParse(id).success) notFound();
  const page = Math.max(1, Number(pageParam) || 1);

  const supabase = await createClient();
  const today = todayInTimeZone(workspace.timezone);
  const weekAgo = addDays(today, -6);

  const [
    { data: child },
    { data: balance },
    { data: entries, count },
    { data: gameSettingsRow },
    { data: weekUsage },
  ] = await Promise.all([
    supabase
      .from("child_profiles")
      .select("id, display_name, avatar, color, archived_at")
      .eq("id", id)
      .eq("workspace_id", workspace.id)
      .maybeSingle(),
    supabase.from("child_balances").select("balance").eq("child_id", id).maybeSingle(),
    supabase
      .from("star_ledger")
      .select("id, entry_type, amount, reason, created_at", { count: "exact" })
      .eq("child_id", id)
      .eq("workspace_id", workspace.id)
      .order("created_at", { ascending: false })
      .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1),
    supabase
      .from("child_game_settings")
      .select(
        "daily_limit_minutes, weekend_limit_minutes, bonus_star_value, daily_bonus_cap, preferred_language, math_level, reading_level",
      )
      .eq("child_id", id)
      .maybeSingle(),
    supabase
      .from("child_game_usage_daily")
      .select("usage_date, seconds_used, bonus_minutes")
      .eq("child_id", id)
      .gte("usage_date", weekAgo)
      .lte("usage_date", today),
  ]);
  if (!child) notFound();
  const totalPages = Math.max(1, Math.ceil((count ?? 0) / PAGE_SIZE));
  const gameSettings = resolveGameSettings(gameSettingsRow);
  const todayUsage = (weekUsage ?? []).find((u) => u.usage_date === today);
  const todaySeconds = todayUsage?.seconds_used ?? 0;
  const weekSeconds = (weekUsage ?? []).reduce((sum, u) => sum + u.seconds_used, 0);

  return (
    <>
      <Link href="/children" className="mb-4 inline-block font-bold text-sky-dusk hover:underline">
        ← All children
      </Link>
      <header className="mb-6 flex flex-wrap items-center gap-4">
        <ChildAvatar avatar={child.avatar} color={child.color} size="lg" />
        <div className="flex-1">
          <h1 className="text-3xl font-extrabold">{child.display_name}</h1>
          <StarCount value={balance?.balance ?? 0} label={`Balance: ${balance?.balance ?? 0} stars`} />
        </div>
        {!child.archived_at ? (
          <form action={startChildView.bind(null, child.id)}>
            <button className={buttonClasses("star")}>Open {child.display_name}&apos;s view</button>
          </form>
        ) : null}
      </header>

      <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
        <Card>
          <h2 className="mb-3 text-lg font-extrabold">Star history</h2>
          {entries && entries.length > 0 ? (
            <>
              <ul className="divide-y divide-line">
                {entries.map((e) => (
                  <li key={e.id} className="flex items-center gap-3 py-2.5">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold">{e.reason || ENTRY_LABELS[e.entry_type]}</p>
                      <p className="text-sm text-ink-soft">
                        {ENTRY_LABELS[e.entry_type]} · {formatDateTime(e.created_at, workspace.timezone)}
                      </p>
                    </div>
                    <span className={`font-extrabold ${e.amount > 0 ? "text-emerald-700" : "text-rose-700"}`}>
                      {e.amount > 0 ? `+${e.amount}` : e.amount}
                    </span>
                  </li>
                ))}
              </ul>
              {totalPages > 1 ? (
                <nav aria-label="Star history pages" className="mt-4 flex items-center justify-between text-sm">
                  {page > 1 ? (
                    <Link href={`?page=${page - 1}`} className={buttonClasses("secondary", "sm")}>
                      Newer
                    </Link>
                  ) : (
                    <span />
                  )}
                  <span className="text-ink-soft">
                    Page {page} of {totalPages}
                  </span>
                  {page < totalPages ? (
                    <Link href={`?page=${page + 1}`} className={buttonClasses("secondary", "sm")}>
                      Older
                    </Link>
                  ) : (
                    <span />
                  )}
                </nav>
              ) : null}
            </>
          ) : (
            <EmptyState title="No stars yet">Approved missions and rewards will show up here.</EmptyState>
          )}
        </Card>

        <div className="space-y-6">
          {!child.archived_at ? (
            <>
              <Card>
                <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h2 className="text-lg font-extrabold">Play &amp; Learn</h2>
                    <p className="text-sm text-ink-soft">
                      Today: <strong>{formatPlayedMinutes(todaySeconds)}</strong> · Last 7 days:{" "}
                      <strong>{formatPlayedMinutes(weekSeconds)}</strong>
                    </p>
                  </div>
                  {todaySeconds > 0 ? (
                    <form action={resetGameTimeToday.bind(null, child.id)}>
                      <button className={buttonClasses("secondary", "sm")}>Reset today&apos;s timer</button>
                    </form>
                  ) : null}
                </div>
                <GameSettingsForm childId={child.id} settings={gameSettings} />
              </Card>
              <Card>
                <h2 className="mb-1 text-lg font-extrabold">Adjust stars</h2>
                <p className="mb-4 text-sm text-ink-soft">
                  For corrections or one-off bonuses. Every change is recorded, never overwritten.
                </p>
                <AdjustStarsForm childId={child.id} />
              </Card>
              <Card>
                <h2 className="mb-4 text-lg font-extrabold">Edit profile</h2>
                <ChildForm child={child} />
              </Card>
              <Card>
                <h2 className="mb-1 text-lg font-extrabold">Archive profile</h2>
                <p className="mb-3 text-sm text-ink-soft">
                  Hides {child.display_name} and cancels upcoming missions. Star history is kept and the profile can be
                  restored.
                </p>
                <form action={archiveChild.bind(null, child.id)}>
                  <button className={buttonClasses("danger", "sm")}>Archive {child.display_name}</button>
                </form>
              </Card>
            </>
          ) : (
            <EmptyState title="This profile is archived">Restore it from the Children page to make changes.</EmptyState>
          )}
        </div>
      </div>
    </>
  );
}
