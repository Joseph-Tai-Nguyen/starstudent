import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { buttonClasses } from "@/components/ui/button";
import { Card, PageHeader } from "@/components/ui/misc";
import { archiveMission } from "@/features/missions/actions";
import { MissionForm } from "@/features/missions/mission-form";
import { requireAdult } from "@/lib/auth/session";
import { todayInTimeZone } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Edit mission" };

export default async function EditMissionPage({ params }: PageProps<"/missions/[id]/edit">) {
  const { workspace } = await requireAdult();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();

  const supabase = await createClient();
  const [{ data: mission }, { data: children }] = await Promise.all([
    supabase
      .from("missions")
      .select("id, title, description, star_value, recurrence, weekdays, start_on, end_on, is_active, mission_children (child_id)")
      .eq("id", id)
      .eq("workspace_id", workspace.id)
      .is("archived_at", null)
      .maybeSingle(),
    supabase
      .from("child_profiles")
      .select("id, display_name, avatar, color")
      .eq("workspace_id", workspace.id)
      .is("archived_at", null)
      .order("created_at"),
  ]);
  if (!mission) notFound();

  return (
    <>
      <Link href="/missions" className="mb-4 inline-block font-bold text-sky-dusk hover:underline">
        ← Missions
      </Link>
      <PageHeader title="Edit mission" description="Changes apply from today. Past missions and stars stay as they were." />
      <div className="grid max-w-2xl gap-6">
        <Card>
          <MissionForm
            mission={{ ...mission, child_ids: mission.mission_children.map((mc) => mc.child_id) }}
            childOptions={children ?? []}
            today={todayInTimeZone(workspace.timezone)}
          />
        </Card>
        <Card>
          <h2 className="mb-1 text-lg font-extrabold">Archive mission</h2>
          <p className="mb-3 text-sm text-ink-soft">
            Removes it from the list and cancels upcoming days. Completed missions and earned stars are kept.
          </p>
          <form action={archiveMission.bind(null, mission.id)}>
            <button className={buttonClasses("danger", "sm")}>Archive mission</button>
          </form>
        </Card>
      </div>
    </>
  );
}
