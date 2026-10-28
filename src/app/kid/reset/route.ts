import { NextResponse, type NextRequest } from "next/server";
import { CHILD_VIEW_COOKIE } from "@/lib/auth/constants";
import { getWorkspace } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

/**
 * Clears a child-view cookie that points at a child who no longer exists (or was
 * archived). If the child is still valid, this does nothing: leaving a valid
 * child view always requires the parent PIN.
 */
export async function GET(request: NextRequest) {
  const childId = request.cookies.get(CHILD_VIEW_COOKIE)?.value;
  const workspace = await getWorkspace();

  if (childId && workspace) {
    const supabase = await createClient();
    const { data } = await supabase
      .from("child_profiles")
      .select("id")
      .eq("id", childId)
      .eq("workspace_id", workspace.id)
      .is("archived_at", null)
      .maybeSingle();
    if (data) return NextResponse.redirect(new URL("/kid", request.nextUrl.origin));
  }

  const response = NextResponse.redirect(new URL(workspace ? "/children" : "/", request.nextUrl.origin));
  response.cookies.delete(CHILD_VIEW_COOKIE);
  return response;
}
