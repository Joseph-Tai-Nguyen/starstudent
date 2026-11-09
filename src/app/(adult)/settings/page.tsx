import type { Metadata } from "next";
import { Card, PageHeader } from "@/components/ui/misc";
import { ChangePasswordForm } from "@/features/auth/forms";
import { ChangePinForm, DisplayNameForm, FamilySettingsForm } from "@/features/workspaces/forms";
import { requireAdult } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const { user, workspace } = await requireAdult();
  const supabase = await createClient();
  const { data: profile } = await supabase.from("profiles").select("display_name").eq("id", user.id).maybeSingle();

  return (
    <>
      <PageHeader title="Settings" />
      <div className="grid max-w-2xl gap-6">
        <Card>
          <h2 className="mb-4 text-lg font-extrabold">Family</h2>
          <FamilySettingsForm name={workspace.name} timezone={workspace.timezone} canEdit={workspace.role === "owner"} />
        </Card>
        <Card>
          <h2 className="mb-1 text-lg font-extrabold">Parent PIN</h2>
          <p className="mb-4 text-sm text-ink-soft">
            Needed to leave a child&apos;s view. It keeps curious fingers out of the grown-up screens on a shared device;
            it isn&apos;t a replacement for your account password.
          </p>
          <ChangePinForm />
        </Card>
        <Card>
          <h2 className="mb-1 text-lg font-extrabold">Your account</h2>
          <p className="mb-4 text-sm text-ink-soft">Signed in as {user.email}</p>
          <DisplayNameForm displayName={profile?.display_name ?? ""} />
        </Card>
        <Card>
          <h2 id="password" className="mb-1 scroll-mt-24 text-lg font-extrabold">
            Password
          </h2>
          <p className="mb-4 text-sm text-ink-soft">
            The system can&apos;t send password-reset emails, so this is the only place to change your password. Keep
            it somewhere safe.
          </p>
          <ChangePasswordForm />
        </Card>
      </div>
    </>
  );
}
