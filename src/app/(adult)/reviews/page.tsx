import type { Metadata } from "next";
import { ChildAvatar } from "@/components/child-avatar";
import { buttonClasses } from "@/components/ui/button";
import { Badge, Card, EmptyState, PageHeader, StarCount } from "@/components/ui/misc";
import { approveAllGameBonuses } from "@/features/reviews/actions";
import { GameBonusReviewForm, RedemptionReviewForm, SubmissionReviewForm } from "@/features/reviews/review-forms";
import { requireAdult } from "@/lib/auth/session";
import { formatDate, formatDateTime } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Reviews" };

export default async function ReviewsPage() {
  const { workspace } = await requireAdult();
  const supabase = await createClient();

  const [
    { data: submissions },
    { data: gameBonuses },
    { data: redemptions },
    { data: recentSubmissions },
    { data: recentBonuses },
  ] = await Promise.all([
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
      .from("game_bonus_requests")
      .select("id, summary, star_value, requested_at, child_profiles (display_name, avatar, color)")
      .eq("workspace_id", workspace.id)
      .eq("status", "pending")
      .order("requested_at")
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
    supabase
      .from("game_bonus_requests")
      .select("id, status, reviewed_at, stars_awarded, summary, child_profiles (display_name)")
      .eq("workspace_id", workspace.id)
      .neq("status", "pending")
      .order("reviewed_at", { ascending: false })
      .limit(10),
  ]);

  const recent = [
    ...(recentSubmissions ?? []).map((s) => ({
      id: `m-${s.id}`,
      label: `${s.child_profiles?.display_name} — ${s.mission_assignments?.missions?.title}`,
      status: s.status,
      stars: s.stars_awarded ?? 0,
      reviewedAt: s.reviewed_at ?? "",
      declinedLabel: "Sent back",
    })),
    ...(recentBonuses ?? []).map((b) => ({
      id: `g-${b.id}`,
      label: `${b.child_profiles?.display_name} — 🎮 ${b.summary}`,
      status: b.status,
      stars: b.stars_awarded ?? 0,
      reviewedAt: b.reviewed_at ?? "",
      declinedLabel: "Declined",
    })),
  ]
    .sort((a, b) => b.reviewedAt.localeCompare(a.reviewedAt))
    .slice(0, 12);

  const nothingPending = !submissions?.length && !gameBonuses?.length && !redemptions?.length;

  return (
    <>
      <PageHeader title="Reviews" description="Check finished missions, Play & Learn bonuses, and reward requests." />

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

      {gameBonuses && gameBonuses.length > 0 ? (
        <section aria-labelledby="game-bonuses-heading" className="mb-8">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 id="game-bonuses-heading" className="text-xl font-extrabold">
              Play &amp; Learn bonuses ({gameBonuses.length})
            </h2>
            {gameBonuses.length > 1 ? (
              <form action={approveAllGameBonuses}>
                <button className={buttonClasses("secondary", "sm")}>Approve all ({gameBonuses.length})</button>
              </form>
            ) : null}
          </div>
          <ul className="grid gap-3 md:grid-cols-2">
            {gameBonuses.map((g) => {
              const c = g.child_profiles;
              return (
                <li key={g.id}>
                  <Card className="space-y-3">
                    <div className="flex items-start gap-3">
                      {c ? <ChildAvatar avatar={c.avatar} color={c.color} /> : null}
                      <div className="min-w-0 flex-1">
                        <p className="font-extrabold">🎮 {g.summary}</p>
                        <p className="text-sm text-ink-soft">
                          {c?.display_name} · finished {formatDateTime(g.requested_at, workspace.timezone)}
                        </p>
                      </div>
                      <StarCount value={g.star_value} size="sm" />
                    </div>
                    <GameBonusReviewForm requestId={g.id} suggestedStars={g.star_value} />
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

      {recent.length > 0 ? (
        <section aria-labelledby="recent-heading">
          <h2 id="recent-heading" className="mb-3 text-xl font-extrabold">
            Recently reviewed
          </h2>
          <Card>
            <ul className="divide-y divide-line">
              {recent.map((item) => (
                <li key={item.id} className="flex flex-wrap items-center gap-2 py-2.5">
                  <span className="flex-1 font-semibold">{item.label}</span>
                  {item.status === "approved" ? (
                    <Badge tone="good">+{item.stars} stars</Badge>
                  ) : (
                    <Badge tone="muted">{item.declinedLabel}</Badge>
                  )}
                  {item.reviewedAt ? (
                    <span className="text-sm text-ink-soft">{formatDateTime(item.reviewedAt, workspace.timezone)}</span>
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
