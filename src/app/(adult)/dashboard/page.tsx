import type { Metadata } from "next";
import Link from "next/link";
import { ChildAvatar } from "@/components/child-avatar";
import { buttonClasses } from "@/components/ui/button";
import { inputClasses } from "@/components/ui/field";
import { Card, EmptyState, PageHeader } from "@/components/ui/misc";
import { requireAdult } from "@/lib/auth/session";
import { formatDate, resolveDateRange } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";
import { friendlyError } from "@/lib/errors";

export const metadata: Metadata = { title: "Dashboard" };

type ChildMetrics = {
  id: string;
  display_name: string;
  avatar: string;
  color: string;
  missions_completed: number;
  due_assignments: number;
  completed_due: number;
  stars_earned: number;
  game_bonus_stars?: number;
  stars_spent: number;
  stars_adjusted: number;
  rewards_redeemed: number;
  balance: number;
};

type Metrics = Omit<ChildMetrics, "id" | "display_name" | "avatar" | "color" | "balance"> & {
  from: string;
  to: string;
  timezone: string;
  today: string;
  pending_reviews: number;
  pending_game_bonuses?: number;
  pending_redemptions: number;
  children: ChildMetrics[];
};

function rate(done: number, due: number) {
  return due > 0 ? `${Math.round((done / due) * 100)}%` : "—";
}

const PRESETS = [
  { value: "7d", label: "7 days" },
  { value: "30d", label: "30 days" },
  { value: "month", label: "This month" },
] as const;

export default async function DashboardPage({ searchParams }: PageProps<"/dashboard">) {
  const { workspace } = await requireAdult();
  const sp = await searchParams;
  const str = (v: string | string[] | undefined) => (typeof v === "string" ? v : undefined);
  const range = resolveDateRange({ range: str(sp.range), from: str(sp.from), to: str(sp.to) }, workspace.timezone);
  const childParam = str(sp.child);

  const supabase = await createClient();
  const { data: kids } = await supabase
    .from("child_profiles")
    .select("id, display_name")
    .eq("workspace_id", workspace.id)
    .is("archived_at", null)
    .order("created_at");
  const childId = kids?.some((k) => k.id === childParam) ? childParam : undefined;

  const { data, error } = await supabase.rpc("dashboard_metrics", {
    p_workspace: workspace.id,
    p_from: range.from,
    p_to: range.to,
    p_child: childId,
  });
  const m = data as Metrics | null;

  const linkFor = (preset: string) => {
    const q = new URLSearchParams({ range: preset });
    if (childId) q.set("child", childId);
    return `/dashboard?${q}`;
  };

  return (
    <>
      <PageHeader
        title="Dashboard"
        description={`${range.label}: ${formatDate(range.from)} to ${formatDate(range.to)} (${workspace.timezone.replace(/_/g, " ")})`}
      />

      <Card className="mb-6 space-y-4">
        <nav aria-label="Date range" className="flex flex-wrap gap-2">
          {PRESETS.map((p) => (
            <Link
              key={p.value}
              href={linkFor(p.value)}
              aria-current={range.preset === p.value ? "true" : undefined}
              className={buttonClasses(range.preset === p.value ? "primary" : "secondary", "sm")}
            >
              {p.label}
            </Link>
          ))}
        </nav>
        <form method="get" className="flex flex-wrap items-end gap-3">
          <input type="hidden" name="range" value="custom" />
          <label className="text-sm font-bold">
            From
            <input type="date" name="from" defaultValue={range.from} className={`${inputClasses} mt-1`} />
          </label>
          <label className="text-sm font-bold">
            To
            <input type="date" name="to" defaultValue={range.to} className={`${inputClasses} mt-1`} />
          </label>
          <label className="text-sm font-bold">
            Child
            <select name="child" defaultValue={childId ?? ""} className={`${inputClasses} mt-1`}>
              <option value="">Whole family</option>
              {kids?.map((k) => (
                <option key={k.id} value={k.id}>
                  {k.display_name}
                </option>
              ))}
            </select>
          </label>
          <button className={buttonClasses("secondary", "md")}>Apply</button>
        </form>
      </Card>

      {error || !m ? (
        <p role="alert" className="rounded-xl bg-rose-50 p-4 font-semibold text-rose-800">
          {friendlyError(error)}
        </p>
      ) : !kids?.length ? (
        <EmptyState title="Nothing to show yet">
          <Link href="/children" className="font-bold text-sky-dusk underline">
            Add a child
          </Link>{" "}
          and create missions to see progress here.
        </EmptyState>
      ) : (
        <>
          {m.pending_reviews + (m.pending_game_bonuses ?? 0) + m.pending_redemptions > 0 ? (
            <Link
              href="/reviews"
              className="mb-6 flex items-center justify-between rounded-2xl bg-star-soft p-4 font-bold text-amber-900 hover:bg-amber-100"
            >
              <span>
                {m.pending_reviews} {m.pending_reviews === 1 ? "mission" : "missions"},{" "}
                {m.pending_game_bonuses ?? 0}{" "}
                {(m.pending_game_bonuses ?? 0) === 1 ? "game bonus" : "game bonuses"}, and {m.pending_redemptions}{" "}
                {m.pending_redemptions === 1 ? "reward request" : "reward requests"} waiting for you
              </span>
              <span aria-hidden="true">→</span>
            </Link>
          ) : null}

          <dl className="mb-8 grid grid-cols-2 gap-3 lg:grid-cols-3">
            {[
              { label: "Missions completed", value: m.missions_completed },
              {
                label: "Completion rate",
                value: rate(m.completed_due, m.due_assignments),
                note: m.due_assignments > 0 ? `${m.completed_due} of ${m.due_assignments} due` : "No missions were due",
              },
              { label: "Stars earned", value: m.stars_earned, note: "From missions" },
              { label: "Game bonus stars", value: m.game_bonus_stars ?? 0, note: "From Play & Learn" },
              { label: "Stars spent", value: m.stars_spent },
              { label: "Rewards redeemed", value: m.rewards_redeemed },
              {
                label: "Adjustments",
                value: m.stars_adjusted > 0 ? `+${m.stars_adjusted}` : m.stars_adjusted,
              },
              {
                label: "Waiting for review",
                value: m.pending_reviews + (m.pending_game_bonuses ?? 0),
                note:
                  (m.pending_game_bonuses ?? 0) > 0
                    ? `${m.pending_reviews} missions · ${m.pending_game_bonuses} game`
                    : "Right now",
              },
              { label: "Reward requests", value: m.pending_redemptions, note: "Right now" },
            ].map((s) => (
              <div key={s.label} className="rounded-2xl border border-line bg-white p-4">
                <dt className="text-sm font-bold text-ink-soft">{s.label}</dt>
                <dd className="mt-1 text-3xl font-black text-ink">{s.value}</dd>
                {s.note ? <dd className="text-xs text-ink-soft">{s.note}</dd> : null}
              </div>
            ))}
          </dl>

          <Card className="mb-6 overflow-x-auto">
            <h2 className="mb-3 text-lg font-extrabold">By child</h2>
            <table className="w-full min-w-[36rem] text-left">
              <thead className="text-sm text-ink-soft">
                <tr>
                  <th scope="col" className="py-2 pr-3 font-bold">Child</th>
                  <th scope="col" className="px-3 py-2 text-right font-bold">Completed</th>
                  <th scope="col" className="px-3 py-2 text-right font-bold">Rate</th>
                  <th scope="col" className="px-3 py-2 text-right font-bold">Earned</th>
                  <th scope="col" className="px-3 py-2 text-right font-bold">Game</th>
                  <th scope="col" className="px-3 py-2 text-right font-bold">Spent</th>
                  <th scope="col" className="py-2 pl-3 text-right font-bold">Balance now</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {m.children.map((c) => (
                  <tr key={c.id}>
                    <th scope="row" className="py-2.5 pr-3 font-bold">
                      <span className="flex items-center gap-2">
                        <ChildAvatar avatar={c.avatar} color={c.color} size="sm" /> {c.display_name}
                      </span>
                    </th>
                    <td className="px-3 py-2.5 text-right">{c.missions_completed}</td>
                    <td className="px-3 py-2.5 text-right">{rate(c.completed_due, c.due_assignments)}</td>
                    <td className="px-3 py-2.5 text-right">{c.stars_earned}</td>
                    <td className="px-3 py-2.5 text-right">{c.game_bonus_stars ?? 0}</td>
                    <td className="px-3 py-2.5 text-right">{c.stars_spent}</td>
                    <td className="py-2.5 pl-3 text-right font-extrabold">★ {c.balance}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>

          <details className="rounded-2xl border border-line bg-white p-4 text-sm">
            <summary className="cursor-pointer font-bold">What do these numbers mean?</summary>
            <dl className="mt-3 space-y-2 text-ink-soft">
              <div>
                <dt className="inline font-bold text-ink">Dates: </dt>
                <dd className="inline">
                  Both dates are included, and each day runs midnight to midnight in {workspace.timezone.replace(/_/g, " ")}.
                </dd>
              </div>
              <div>
                <dt className="inline font-bold text-ink">Missions completed: </dt>
                <dd className="inline">missions you approved during the period.</dd>
              </div>
              <div>
                <dt className="inline font-bold text-ink">Completion rate: </dt>
                <dd className="inline">
                  of the missions due in the period (up to today), the share that ended up approved. Cancelled days are
                  left out; missions sent back or not done count as not completed.
                </dd>
              </div>
              <div>
                <dt className="inline font-bold text-ink">Stars earned / spent: </dt>
                <dd className="inline">stars from approved missions, and stars spent on approved rewards, during the period.</dd>
              </div>
              <div>
                <dt className="inline font-bold text-ink">Game bonus stars: </dt>
                <dd className="inline">stars from Play &amp; Learn rounds that you approved in Reviews during the period.</dd>
              </div>
              <div>
                <dt className="inline font-bold text-ink">Adjustments: </dt>
                <dd className="inline">manual corrections and bonuses recorded during the period (net).</dd>
              </div>
              <div>
                <dt className="inline font-bold text-ink">Waiting / requests: </dt>
                <dd className="inline">what needs your attention right now, regardless of dates.</dd>
              </div>
            </dl>
          </details>
        </>
      )}
    </>
  );
}
