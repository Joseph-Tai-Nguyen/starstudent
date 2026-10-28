import type { Metadata } from "next";
import Link from "next/link";
import { ChildAvatar } from "@/components/child-avatar";
import { buttonClasses } from "@/components/ui/button";
import { Badge, Card, EmptyState, PageHeader, StarCount } from "@/components/ui/misc";
import { requireAdult } from "@/lib/auth/session";
import { formatDate } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Missions" };

const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function scheduleLabel(m: { recurrence: string; weekdays: number[]; start_on: string; end_on: string | null }) {
  if (m.recurrence === "once") return `Once, on ${formatDate(m.start_on)}`;
  const until = m.end_on ? ` until ${formatDate(m.end_on)}` : "";
  if (m.recurrence === "daily") return `Every day${until}`;
  const days = [...m.weekdays].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)).map((d) => DAY_NAMES[d]);
  return `Every ${days.join(", ")}${until}`;
}

export default async function MissionsPage() {
  const { workspace } = await requireAdult();
  const supabase = await createClient();
  const { data: missions } = await supabase
    .from("missions")
    .select(
      "id, title, description, star_value, recurrence, weekdays, start_on, end_on, is_active, archived_at, mission_children (child_profiles (id, display_name, avatar, color))",
    )
    .eq("workspace_id", workspace.id)
    .is("archived_at", null)
    .order("is_active", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(200);

  return (
    <>
      <PageHeader
        title="Missions"
        description="Reusable tasks. Each scheduled day creates a fresh mission for each child."
        action={
          <Link href="/missions/new" className={buttonClasses("primary")}>
            + New mission
          </Link>
        }
      />

      {!missions || missions.length === 0 ? (
        <EmptyState title="No missions yet">
          <Link href="/missions/new" className="font-bold text-sky-dusk underline">
            Create your first mission
          </Link>{" "}
          — like “Make your bed” or “Feed the dog”.
        </EmptyState>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {missions.map((m) => (
            <li key={m.id}>
              <Card className="flex h-full flex-col gap-2">
                <div className="flex items-start justify-between gap-3">
                  <h2 className="text-lg font-extrabold">{m.title}</h2>
                  <StarCount value={m.star_value} size="sm" />
                </div>
                {m.description ? <p className="text-ink-soft">{m.description}</p> : null}
                <p className="text-sm font-semibold text-ink-soft">{scheduleLabel(m)}</p>
                <div className="mt-auto flex flex-wrap items-center gap-2 pt-2">
                  {m.mission_children.map(({ child_profiles: c }) =>
                    c ? (
                      <span key={c.id} className="inline-flex items-center gap-1 text-sm font-semibold">
                        <ChildAvatar avatar={c.avatar} color={c.color} size="sm" />
                        {c.display_name}
                      </span>
                    ) : null,
                  )}
                  {!m.is_active ? <Badge tone="muted">Paused</Badge> : null}
                  <Link href={`/missions/${m.id}/edit`} className={buttonClasses("secondary", "sm", "ml-auto")}>
                    Edit
                  </Link>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
