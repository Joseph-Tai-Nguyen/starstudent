import { StarCount } from "@/components/ui/misc";
import { DidItButton } from "@/features/kid/kid-buttons";
import { requireChildView } from "@/lib/auth/session";
import { addDays, formatDate, todayInTimeZone } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";

const LOOKBACK_DAYS = 6;

type Assignment = {
  id: string;
  due_on: string;
  status: "open" | "submitted" | "approved" | "cancelled";
  star_value: number;
  missions: { title: string; description: string } | null;
  mission_submissions: { status: string; feedback: string | null; reviewed_at: string | null }[];
};

function latestFeedback(a: Assignment) {
  const reviewed = a.mission_submissions
    .filter((s) => s.reviewed_at)
    .sort((x, y) => (y.reviewed_at ?? "").localeCompare(x.reviewed_at ?? ""));
  return reviewed[0];
}

function MissionCard({ a, today }: { a: Assignment; today: string }) {
  const last = latestFeedback(a);
  return (
    <li className="rounded-3xl bg-white p-5 shadow-lg">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-xl font-black">{a.missions?.title}</p>
          {a.missions?.description ? <p className="mt-1 text-ink-soft">{a.missions.description}</p> : null}
          {a.due_on !== today ? (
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

export default async function KidHome() {
  const { workspace, child } = await requireChildView();
  const supabase = await createClient();
  const today = todayInTimeZone(workspace.timezone);
  const from = addDays(today, -LOOKBACK_DAYS);

  await supabase.rpc("ensure_assignments", { p_workspace: workspace.id, p_from: from, p_to: today });
  const { data } = await supabase
    .from("mission_assignments")
    .select("id, due_on, status, star_value, missions (title, description), mission_submissions (status, feedback, reviewed_at)")
    .eq("child_id", child.id)
    .gte("due_on", from)
    .lte("due_on", today)
    .neq("status", "cancelled")
    .order("due_on", { ascending: false })
    .limit(100);

  const assignments = (data ?? []) as Assignment[];
  const todays = assignments.filter((a) => a.due_on === today);
  const earlier = assignments.filter((a) => a.due_on < today && a.status === "open");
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
              <MissionCard key={a.id} a={a} today={today} />
            ))}
          </ul>
        )}
      </section>

      {earlier.length > 0 ? (
        <section aria-labelledby="earlier-heading">
          <h2 id="earlier-heading" className="mb-3 text-xl font-black text-white">
            Still time to finish
          </h2>
          <ul className="space-y-4">
            {earlier.map((a) => (
              <MissionCard key={a.id} a={a} today={today} />
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
