import { StarCount } from "@/components/ui/misc";
import { cancelRequest } from "@/features/kid/actions";
import { AskRewardButton } from "@/features/kid/kid-buttons";
import { requireChildView } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Rewards" };

export default async function KidRewards() {
  const { workspace, child } = await requireChildView();
  const supabase = await createClient();

  const [{ data: rewards }, { data: balance }, { data: requests }] = await Promise.all([
    supabase
      .from("rewards")
      .select("id, title, description, star_cost")
      .eq("workspace_id", workspace.id)
      .eq("is_active", true)
      .is("archived_at", null)
      .order("star_cost"),
    supabase.from("child_balances").select("balance").eq("child_id", child.id).maybeSingle(),
    supabase
      .from("reward_redemptions")
      .select("id, status, star_cost, rewards (title)")
      .eq("child_id", child.id)
      .in("status", ["pending", "approved", "declined"])
      .order("requested_at", { ascending: false })
      .limit(10),
  ]);

  const held = (requests ?? []).filter((r) => r.status === "pending").reduce((sum, r) => sum + r.star_cost, 0);
  const available = Math.max(0, (balance?.balance ?? 0) - held);

  return (
    <div className="space-y-8">
      <section aria-labelledby="rewards-heading">
        <h1 id="rewards-heading" className="mb-1 text-2xl font-black text-white">
          Rewards
        </h1>
        <p className="mb-4 font-semibold text-white/80">
          You can use {available} {available === 1 ? "star" : "stars"}
          {held > 0 ? ` (${held} waiting on a request)` : ""}.
        </p>
        {!rewards || rewards.length === 0 ? (
          <p className="rounded-3xl bg-white/10 p-6 text-center text-lg font-bold text-white">
            No rewards yet. Ask a grown-up to add some! 🎁
          </p>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2">
            {rewards.map((r) => {
              const progress = Math.min(100, Math.round((available / r.star_cost) * 100));
              const canAsk = available >= r.star_cost;
              return (
                <li key={r.id} className="flex flex-col rounded-3xl bg-white p-5 shadow-lg">
                  <div className="flex items-start gap-3">
                    <p className="min-w-0 flex-1 text-xl font-black">🎁 {r.title}</p>
                    <StarCount value={r.star_cost} label={`Costs ${r.star_cost} stars`} />
                  </div>
                  {r.description ? <p className="mt-1 text-ink-soft">{r.description}</p> : null}
                  <div className="mt-auto pt-4">
                    {canAsk ? (
                      <AskRewardButton rewardId={r.id} label={r.title} />
                    ) : (
                      <>
                        <div
                          role="progressbar"
                          aria-label={`Progress toward ${r.title}`}
                          aria-valuemin={0}
                          aria-valuemax={r.star_cost}
                          aria-valuenow={available}
                          className="h-3 overflow-hidden rounded-full bg-stone-100"
                        >
                          <div className="h-full rounded-full bg-star" style={{ width: `${progress}%` }} />
                        </div>
                        <p className="mt-2 text-sm font-bold text-ink-soft">
                          {r.star_cost - available} more {r.star_cost - available === 1 ? "star" : "stars"} to go!
                        </p>
                      </>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {requests && requests.length > 0 ? (
        <section aria-labelledby="requests-heading">
          <h2 id="requests-heading" className="mb-3 text-xl font-black text-white">
            My requests
          </h2>
          <ul className="space-y-2">
            {requests.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center gap-3 rounded-2xl bg-white p-4">
                <span className="flex-1 font-bold">{r.rewards?.title}</span>
                {r.status === "pending" ? (
                  <>
                    <span className="font-bold text-amber-800">⏳ Waiting</span>
                    <form action={cancelRequest.bind(null, r.id)}>
                      <button className="rounded-lg px-2 py-1 text-sm font-bold text-ink-soft underline hover:text-ink">
                        Never mind
                      </button>
                    </form>
                  </>
                ) : r.status === "approved" ? (
                  <span className="font-bold text-emerald-800">🎉 Yours!</span>
                ) : (
                  <span className="font-bold text-ink-soft">Not this time</span>
                )}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
