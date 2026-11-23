import type { ReactNode } from "react";
import { StarCount } from "@/components/ui/misc";
import { DidItButton } from "@/features/kid/kid-buttons";
import { earlierWindows, groupByDay, groupByMonth } from "@/features/kid/mission-groups";
import { requireChildView } from "@/lib/auth/session";
import { addDays, formatDate, todayInTimeZone } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";

type Assignment = {
  id: string;
  due_on: string;
  status: "open" | "submitted" | "approved" | "cancelled";
  star_value: number;
  missions: { title: string; description: string } | null;
  mission_submissions: { status: string; feedback: string | null; reviewed_at: string | null }[];
};

const ASSIGNMENT_FIELDS = "id, due_on, status, star_value, mission_submissions (status, feedback, reviewed_at)";

function latestFeedback(a: Assignment) {
  const reviewed = a.mission_submissions
    .filter((s) => s.reviewed_at)
    .sort((x, y) => (y.reviewed_at ?? "").localeCompare(x.reviewed_at ?? ""));
  return reviewed[0];
}

function MissionCard({ a, showDate }: { a: Assignment; showDate?: boolean }) {
  const last = latestFeedback(a);
  return (
    <li className="rounded-3xl bg-white p-5 shadow-lg">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-xl font-black">{a.missions?.title}</p>
          {a.missions?.description ? <p className="mt-1 text-ink-soft">{a.missions.description}</p> : null}
          {showDate ? (
            <p className="mt-1 text-sm font-bold text-ink-soft">From {formatDate(a.due_on, { year: undefined, weekday: "long" })}</p>
          ) : null}
        </div>
        <StarCount value={a.star_value} label={`Worth ${a.star_value} stars`} />
      </div>

      <div className="mt-4">
        {a.status === "open" ? (
          <>
            {last?.status === "declined" ? (
              <p className="mb-3 rounded-2xl bg-indigo-50 p-3 font-semibold text-indigo-900">
                Almost there — give it another go!{last.feedback ? ` “${last.feedback}”` : ""}
              </p>
            ) : null}
            <DidItButton assignmentId={a.id} />
          </>
        ) : a.status === "submitted" ? (
          <p className="rounded-2xl bg-star-soft p-3 font-bold text-amber-900">⏳ Waiting for a grown-up to check</p>
        ) : (
          <p className="rounded-2xl bg-emerald-50 p-3 font-bold text-emerald-900">
            🌟 Done! You earned {a.star_value} {a.star_value === 1 ? "star" : "stars"}.
            {last?.feedback ? <span className="block font-semibold">“{last.feedback}”</span> : null}
          </p>
        )}
      </div>
    </li>
  );
}

/** A collapsible group of missions. Native <details>, so it works without client JS. */
function MissionGroup({ title, items, showDates }: { title: ReactNode; items: Assignment[]; showDates?: boolean }) {
  const stars = items.reduce((sum, a) => sum + a.star_value, 0);
  return (
    <details className="group rounded-3xl bg-white/10">
      <summary className="flex cursor-pointer list-none items-center gap-3 rounded-3xl px-5 py-4 text-white hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-star [&::-webkit-details-marker]:hidden">
        <span className="min-w-0 flex-1 text-lg font-black">{title}</span>
        <span className="shrink-0 text-sm font-bold text-white/80">
          {items.length} to finish · ⭐ {stars}
        </span>
        <span aria-hidden="true" className="shrink-0 text-white/80 transition-transform group-open:rotate-180">
          ▾
        </span>
      </summary>
      <ul className="space-y-4 px-2 pb-2 sm:px-3 sm:pb-3">
        {items.map((a) => (
          <MissionCard key={a.id} a={a} showDate={showDates} />
        ))}
      </ul>
    </details>
  );
}

function dayLabel(day: string, today: string) {
  return day === addDays(today, -1) ? "Yesterday" : formatDate(day, { year: undefined, weekday: "long" });
}

function monthLabel(month: string) {
  return formatDate(`${month}-01`, { day: undefined, month: "long", year: "numeric" });
}

export default async function KidHome() {
  const { workspace, child } = await requireChildView();
  const supabase = await createClient();
  const today = todayInTimeZone(workspace.timezone);
  const { dailyFrom, otherFrom, to: yesterday } = earlierWindows(today);

  await supabase.rpc("ensure_assignments", { p_workspace: workspace.id, p_from: otherFrom, p_to: today });

  const [todayRes, dailyRes, otherRes] = await Promise.all([
    supabase
      .from("mission_assignments")
      .select(`${ASSIGNMENT_FIELDS}, missions (title, description)`)
      .eq("child_id", child.id)
      .eq("due_on", today)
      .neq("status", "cancelled")
      .order("created_at", { ascending: true })
      .limit(100),
    // Earlier daily missions: one week, grouped by day.
    supabase
      .from("mission_assignments")
      .select(`${ASSIGNMENT_FIELDS}, missions!inner (title, description, recurrence)`)
      .eq("child_id", child.id)
      .eq("status", "open")
      .eq("missions.recurrence", "daily")
      .gte("due_on", dailyFrom)
      .lte("due_on", yesterday)
      .order("due_on", { ascending: false })
      .limit(200),
    // Earlier one-time and certain-days missions: one month, grouped by month.
    supabase
      .from("mission_assignments")
      .select(`${ASSIGNMENT_FIELDS}, missions!inner (title, description, recurrence)`)
      .eq("child_id", child.id)
      .eq("status", "open")
      .neq("missions.recurrence", "daily")
      .gte("due_on", otherFrom)
      .lte("due_on", yesterday)
      .order("due_on", { ascending: false })
      .limit(100),
  ]);

  const todays = (todayRes.data ?? []) as Assignment[];
  const dailyGroups = groupByDay((dailyRes.data ?? []) as Assignment[]);
  const otherGroups = groupByMonth((otherRes.data ?? []) as Assignment[]);
  const doneToday = todays.filter((a) => a.status === "approved").length;

  return (
    <div className="space-y-8">
      <section aria-labelledby="today-heading">
        <h1 id="today-heading" className="mb-3 text-2xl font-black text-white">
          Today&apos;s missions
          {todays.length > 0 ? (
            <span className="ml-2 text-base font-bold text-white/70">
              {doneToday} of {todays.length} done
            </span>
          ) : null}
        </h1>
        {todays.length === 0 ? (
          <p className="rounded-3xl bg-white/10 p-6 text-center text-lg font-bold text-white">
            No missions today. Enjoy your day! 🌈
          </p>
        ) : (
          <ul className="space-y-4">
            {todays.map((a) => (
              <MissionCard key={a.id} a={a} />
            ))}
          </ul>
        )}
      </section>

      {dailyGroups.length > 0 || otherGroups.length > 0 ? (
        <section aria-labelledby="earlier-heading" className="space-y-5">
          <h2 id="earlier-heading" className="text-xl font-black text-white">
            Still time to finish
          </h2>

          {dailyGroups.length > 0 ? (
            <div className="space-y-3">
              <h3 className="text-base font-bold text-white/80">Every-day missions · this week</h3>
              {dailyGroups.map((g) => (
                <MissionGroup key={g.key} title={dayLabel(g.key, today)} items={g.items} />
              ))}
            </div>
          ) : null}

          {otherGroups.length > 0 ? (
            <div className="space-y-3">
              <h3 className="text-base font-bold text-white/80">Other missions · this month</h3>
              {otherGroups.map((g) => (
                <MissionGroup key={g.key} title={monthLabel(g.key)} items={g.items} showDates />
              ))}
            </div>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}
