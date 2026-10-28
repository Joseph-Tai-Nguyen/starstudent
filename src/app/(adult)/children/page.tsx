import type { Metadata } from "next";
import Link from "next/link";
import { ChildAvatar } from "@/components/child-avatar";
import { buttonClasses } from "@/components/ui/button";
import { Card, EmptyState, PageHeader, StarCount } from "@/components/ui/misc";
import { restoreChild, startChildView } from "@/features/children/actions";
import { ChildForm } from "@/features/children/forms";
import { requireAdult } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Children" };

export default async function ChildrenPage({ searchParams }: PageProps<"/children">) {
  const { workspace } = await requireAdult();
  const { welcome } = await searchParams;
  const supabase = await createClient();

  const [{ data: children }, { data: balances }] = await Promise.all([
    supabase
      .from("child_profiles")
      .select("id, display_name, avatar, color, archived_at")
      .eq("workspace_id", workspace.id)
      .order("created_at"),
    supabase.from("child_balances").select("child_id, balance").eq("workspace_id", workspace.id),
  ]);
  const balanceOf = new Map((balances ?? []).map((b) => [b.child_id, b.balance ?? 0]));
  const active = (children ?? []).filter((c) => !c.archived_at);
  const archived = (children ?? []).filter((c) => c.archived_at);

  return (
    <>
      <PageHeader title="Children" description="Profiles you manage. Children don't need their own accounts." />

      {welcome && active.length === 0 ? (
        <p role="status" className="mb-5 rounded-2xl bg-star-soft p-4 font-semibold text-amber-900">
          Your family is ready! Add your first child below, then create a mission for them.
        </p>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
        <div className="space-y-3">
          {active.length === 0 ? (
            <EmptyState title="No children yet">Add a child profile to start assigning missions.</EmptyState>
          ) : (
            <ul className="space-y-3">
              {active.map((c) => (
                <li key={c.id}>
                  <Card className="flex flex-wrap items-center gap-3">
                    <ChildAvatar avatar={c.avatar} color={c.color} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-lg font-extrabold">{c.display_name}</p>
                      <StarCount value={balanceOf.get(c.id) ?? 0} size="sm" />
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Link href={`/children/${c.id}`} className={buttonClasses("secondary", "sm")}>
                        Profile &amp; stars
                      </Link>
                      <form action={startChildView.bind(null, c.id)}>
                        <button className={buttonClasses("star", "sm")}>Open {c.display_name}&apos;s view</button>
                      </form>
                    </div>
                  </Card>
                </li>
              ))}
            </ul>
          )}

          {archived.length > 0 ? (
            <details className="rounded-2xl border border-line bg-white p-4">
              <summary className="cursor-pointer font-bold">Archived profiles ({archived.length})</summary>
              <ul className="mt-3 space-y-2">
                {archived.map((c) => (
                  <li key={c.id} className="flex items-center gap-3">
                    <ChildAvatar avatar={c.avatar} color={c.color} size="sm" />
                    <span className="flex-1 font-semibold">{c.display_name}</span>
                    <form action={restoreChild.bind(null, c.id)}>
                      <button className={buttonClasses("ghost", "sm")}>Restore</button>
                    </form>
                  </li>
                ))}
              </ul>
            </details>
          ) : null}
        </div>

        <Card>
          <h2 className="mb-4 text-lg font-extrabold">Add a child</h2>
          <ChildForm />
        </Card>
      </div>
    </>
  );
}
