import type { Metadata } from "next";
import { buttonClasses } from "@/components/ui/button";
import { Badge, Card, EmptyState, PageHeader, StarCount } from "@/components/ui/misc";
import { archiveReward, setRewardActive } from "@/features/rewards/actions";
import { RewardForm } from "@/features/rewards/reward-form";
import { requireAdult } from "@/lib/auth/session";
import { formatDateTime } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Rewards" };

const STATUS_LABEL: Record<string, { label: string; tone: "good" | "muted" | "warn" }> = {
  approved: { label: "Redeemed", tone: "good" },
  declined: { label: "Declined", tone: "muted" },
  cancelled: { label: "Withdrawn", tone: "muted" },
  pending: { label: "Waiting", tone: "warn" },
};

export default async function RewardsPage() {
  const { workspace } = await requireAdult();
  const supabase = await createClient();

  const [{ data: rewards }, { data: history }] = await Promise.all([
    supabase
      .from("rewards")
      .select("id, title, description, star_cost, requires_approval, is_active")
      .eq("workspace_id", workspace.id)
      .is("archived_at", null)
      .order("star_cost"),
    supabase
      .from("reward_redemptions")
      .select("id, status, star_cost, requested_at, child_profiles (display_name), rewards (title)")
      .eq("workspace_id", workspace.id)
      .order("requested_at", { ascending: false })
      .limit(15),
  ]);

  return (
    <>
      <PageHeader title="Rewards" description="What stars can be swapped for. Pending requests appear in Reviews." />

      <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
        <div className="space-y-6">
          {!rewards || rewards.length === 0 ? (
            <EmptyState title="No rewards yet">Add a few ideas — big and small — to give stars a purpose.</EmptyState>
          ) : (
            <ul className="space-y-3">
              {rewards.map((r) => (
                <li key={r.id}>
                  <Card className="space-y-2">
                    <div className="flex items-start gap-3">
                      <div className="min-w-0 flex-1">
                        <p className="text-lg font-extrabold">🎁 {r.title}</p>
                        {r.description ? <p className="text-ink-soft">{r.description}</p> : null}
                        <div className="mt-1 flex flex-wrap gap-2">
                          {r.requires_approval ? <Badge>Needs approval</Badge> : <Badge tone="good">Instant</Badge>}
                          {!r.is_active ? <Badge tone="muted">Hidden</Badge> : null}
                        </div>
                      </div>
                      <StarCount value={r.star_cost} />
                    </div>
                    <details>
                      <summary className="cursor-pointer text-sm font-bold text-sky-dusk">Edit</summary>
                      <div className="mt-3 space-y-4">
                        <RewardForm reward={r} />
                        <div className="flex flex-wrap gap-2 border-t border-line pt-3">
                          <form action={setRewardActive.bind(null, r.id, !r.is_active)}>
                            <button className={buttonClasses("secondary", "sm")}>
                              {r.is_active ? "Hide from children" : "Show to children"}
                            </button>
                          </form>
                          <form action={archiveReward.bind(null, r.id)}>
                            <button className={buttonClasses("danger", "sm")}>Archive</button>
                          </form>
                        </div>
                      </div>
                    </details>
                  </Card>
                </li>
              ))}
            </ul>
          )}

          {history && history.length > 0 ? (
            <Card>
              <h2 className="mb-3 text-lg font-extrabold">Recent requests</h2>
              <ul className="divide-y divide-line">
                {history.map((h) => (
                  <li key={h.id} className="flex flex-wrap items-center gap-2 py-2.5">
                    <span className="flex-1 font-semibold">
                      {h.child_profiles?.display_name} — {h.rewards?.title}
                    </span>
                    <StarCount value={h.star_cost} size="sm" />
                    <Badge tone={STATUS_LABEL[h.status].tone}>{STATUS_LABEL[h.status].label}</Badge>
                    <span className="text-sm text-ink-soft">{formatDateTime(h.requested_at, workspace.timezone)}</span>
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}
        </div>

        <Card>
          <h2 className="mb-4 text-lg font-extrabold">Add a reward</h2>
          <RewardForm />
        </Card>
      </div>
    </>
  );
}
