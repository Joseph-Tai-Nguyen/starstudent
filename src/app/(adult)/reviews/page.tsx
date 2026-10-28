import type { Metadata } from "next";
import { ChildAvatar } from "@/components/child-avatar";
import { Badge, Card, EmptyState, PageHeader, StarCount } from "@/components/ui/misc";
import { RedemptionReviewForm, SubmissionReviewForm } from "@/features/reviews/review-forms";
import { requireAdult } from "@/lib/auth/session";
import { formatDate, formatDateTime } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Reviews" };

export default async function ReviewsPage() {
  const { workspace } = await requireAdult();
  const supabase = await createClient();

  const [{ data: submissions }, { data: redemptions }, { data: recent }] = await Promise.all([
    supabase
      .from("mission_submissions")
      .select(
        "id, submitted_at, child_profiles (display_name, avatar, color), mission_assignments (due_on, star_value, missions (title, description))",
      )
      .eq("workspace_id", workspace.id)
      .eq("status", "pending")
      .order("submitted_at")
      .limit(50),
    supabase
      .from("reward_redemptions")
      .select("id, star_cost, requested_at, child_profiles (display_name, avatar, color), rewards (title)")
      .eq("workspace_id", workspace.id)
      .eq("status", "pending")
      .order("requested_at")
      .limit(50),
    supabase
      .from("mission_submissions")
      .select("id, status, reviewed_at, stars_awarded, child_profiles (display_name), mission_assignments (missions (title))")
      .eq("workspace_id", workspace.id)
      .neq("status", "pending")
      .order("reviewed_at", { ascending: false })
      .limit(10),
  ]);

  const nothingPending = !submissions?.length && !redemptions?.length;

  return (
    <>
      <PageHeader title="Reviews" description="Check finished missions and reward requests." />

      {nothingPending ? (
        <EmptyState title="All caught up! 🎉">Nothing is waiting for review right now.</EmptyState>
      ) : null}

      {submissions && submissions.length > 0 ? (
        <section aria-labelledby="missions-heading" className="mb-8">
          <h2 id="missions-heading" className="mb-3 text-xl font-extrabold">
            Missions to check ({submissions.length})
          </h2>
          <ul className="grid gap-3 md:grid-cols-2">
            {submissions.map((s) => {
              const a = s.mission_assignments;
              const c = s.child_profiles;
              return (
                <li key={s.id}>
                  <Card className="space-y-3">
                    <div className="flex items-start gap-3">
                      {c ? <ChildAvatar avatar={c.avatar} color={c.color} /> : null}
                      <div className="min-w-0 flex-1">
                        <p className="font-extrabold">{a?.missions?.title}</p>
                        <p className="text-sm text-ink-soft">
                          {c?.display_name} · for {a ? formatDate(a.due_on, { year: undefined }) : ""} · sent{" "}
                          {formatDateTime(s.submitted_at, workspace.timezone)}
                        </p>
                      </div>
                      <StarCount value={a?.star_value ?? 0} size="sm" />
                    </div>
                    <SubmissionReviewForm submissionId={s.id} suggestedStars={a?.star_value ?? 0} />
                  </Card>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      {redemptions && redemptions.length > 0 ? (
        <section aria-labelledby="rewards-heading" className="mb-8">
          <h2 id="rewards-heading" className="mb-3 text-xl font-extrabold">
            Reward requests ({redemptions.length})
          </h2>
          <ul className="grid gap-3 md:grid-cols-2">
            {redemptions.map((r) => (
              <li key={r.id}>
                <Card className="space-y-3">
                  <div className="flex items-start gap-3">
                    {r.child_profiles ? (
                      <ChildAvatar avatar={r.child_profiles.avatar} color={r.child_profiles.color} />
                    ) : null}
                    <div className="min-w-0 flex-1">
                      <p className="font-extrabold">🎁 {r.rewards?.title}</p>
                      <p className="text-sm text-ink-soft">
                        {r.child_profiles?.display_name} · asked {formatDateTime(r.requested_at, workspace.timezone)}
                      </p>
                    </div>
                    <StarCount value={r.star_cost} size="sm" />
                  </div>
                  <RedemptionReviewForm redemptionId={r.id} />
                </Card>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {recent && recent.length > 0 ? (
        <section aria-labelledby="recent-heading">
          <h2 id="recent-heading" className="mb-3 text-xl font-extrabold">
            Recently reviewed
          </h2>
          <Card>
            <ul className="divide-y divide-line">
              {recent.map((s) => (
                <li key={s.id} className="flex flex-wrap items-center gap-2 py-2.5">
                  <span className="flex-1 font-semibold">
                    {s.child_profiles?.display_name} — {s.mission_assignments?.missions?.title}
                  </span>
                  {s.status === "approved" ? (
                    <Badge tone="good">+{s.stars_awarded ?? 0} stars</Badge>
                  ) : (
                    <Badge tone="muted">Sent back</Badge>
                  )}
                  {s.reviewed_at ? (
                    <span className="text-sm text-ink-soft">{formatDateTime(s.reviewed_at, workspace.timezone)}</span>
                  ) : null}
                </li>
              ))}
            </ul>
          </Card>
        </section>
      ) : null}
    </>
  );
}
