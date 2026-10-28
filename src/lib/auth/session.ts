import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { CHILD_VIEW_COOKIE, CHILD_VIEW_MAX_AGE_SECONDS } from "./constants";

export type CurrentUser = { id: string; email: string | null };

export type Workspace = {
  id: string;
  name: string;
  timezone: string;
  role: "owner" | "guardian";
};

/** Verified user from the session JWT, or null. Deduplicated per request. */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  if (error || !data?.claims?.sub) return null;
  return { id: data.claims.sub, email: (data.claims.email as string | undefined) ?? null };
});

export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/sign-in");
  return user;
}

/**
 * The adult's workspace, resolved from their membership on the server (never from
 * a client-supplied id). The MVP allows one family per adult.
 */
export const getWorkspace = cache(async (): Promise<Workspace | null> => {
  const user = await getCurrentUser();
  if (!user) return null;
  const supabase = await createClient();
  const { data } = await supabase
    .from("workspace_members")
    .select("role, workspaces (id, name, timezone)")
    .eq("user_id", user.id)
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();
  if (!data?.workspaces) return null;
  return { ...data.workspaces, role: data.role };
});

export async function requireWorkspace(): Promise<{ user: CurrentUser; workspace: Workspace }> {
  const user = await requireUser();
  const workspace = await getWorkspace();
  if (!workspace) redirect("/onboarding");
  return { user, workspace };
}

export async function getChildViewId(): Promise<string | null> {
  const store = await cookies();
  return store.get(CHILD_VIEW_COOKIE)?.value ?? null;
}

/**
 * Guard for adult pages and adult Server Actions. A device in child view cannot
 * reach adult functionality until the parent PIN is entered.
 */
export async function requireAdult() {
  const ctx = await requireWorkspace();
  if (await getChildViewId()) redirect("/kid");
  return ctx;
}

export async function setChildView(childId: string) {
  const store = await cookies();
  store.set(CHILD_VIEW_COOKIE, childId, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: CHILD_VIEW_MAX_AGE_SECONDS,
  });
}

export async function clearChildView() {
  const store = await cookies();
  store.delete(CHILD_VIEW_COOKIE);
}

export type ChildViewContext = {
  user: CurrentUser;
  workspace: Workspace;
  child: { id: string; display_name: string; avatar: string; color: string };
};

/**
 * Guard for the child experience. The child is taken from the httpOnly cookie
 * set by an adult, and re-validated against the adult's workspace via RLS.
 */
export const requireChildView = cache(async (): Promise<ChildViewContext> => {
  const { user, workspace } = await requireWorkspace();
  const childId = await getChildViewId();
  if (!childId) redirect("/children");

  const supabase = await createClient();
  const { data: child } = await supabase
    .from("child_profiles")
    .select("id, display_name, avatar, color")
    .eq("id", childId)
    .eq("workspace_id", workspace.id)
    .is("archived_at", null)
    .maybeSingle();

  // A stale or tampered cookie must not strand the device in child view;
  // /kid/reset clears it (only reachable when the child no longer exists).
  if (!child) redirect("/kid/reset");
  return { user, workspace, child };
});
