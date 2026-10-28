import type { Metadata } from "next";
import Link from "next/link";
import { Card, PageHeader } from "@/components/ui/misc";
import { MissionForm } from "@/features/missions/mission-form";
import { requireAdult } from "@/lib/auth/session";
import { todayInTimeZone } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "New mission" };

export default async function NewMissionPage() {
  const { workspace } = await requireAdult();
  const supabase = await createClient();
  const { data: children } = await supabase
    .from("child_profiles")
    .select("id, display_name, avatar, color")
    .eq("workspace_id", workspace.id)
    .is("archived_at", null)
    .order("created_at");

  return (
    <>
      <Link href="/missions" className="mb-4 inline-block font-bold text-sky-dusk hover:underline">
        ← Missions
      </Link>
      <PageHeader title="New mission" />
      <Card className="max-w-2xl">
        <MissionForm childOptions={children ?? []} today={todayInTimeZone(workspace.timezone)} />
      </Card>
    </>
  );
}
