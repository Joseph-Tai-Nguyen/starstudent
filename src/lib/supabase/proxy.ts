import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { CHILD_VIEW_COOKIE } from "@/lib/auth/constants";
import { getSupabaseEnv } from "./env";

const PUBLIC_PATHS = [
  "/",
  "/sign-in",
  "/sign-up",
  "/forgot-password",
  "/about",
  "/guide",
  "/privacy",
  "/terms",
  "/api/health",
  "/manifest.webmanifest",
];
const PUBLIC_PREFIXES = ["/auth/"];
// Adult-only areas. While a device is in child view these redirect to /kid.
const ADULT_PREFIXES = [
  "/dashboard",
  "/missions",
  "/reviews",
  "/children",
  "/rewards",
  "/settings",
  "/onboarding",
];

function matches(pathname: string, prefix: string) {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

/**
 * Refreshes the Supabase session cookie on every request and applies coarse route
 * gating. This is a convenience layer only: every page and action re-checks the
 * user and workspace on the server, and Postgres RLS enforces data access.
 */
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });
  const { url, key } = getSupabaseEnv();

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options),
        );
        Object.entries(headers).forEach(([k, v]) => response.headers.set(k, v));
      },
    },
  });

  // Do not run code between createServerClient and getClaims(): it refreshes the
  // session and must run on every request.
  const { data } = await supabase.auth.getClaims();
  const isSignedIn = Boolean(data?.claims?.sub);

  const { pathname, search } = request.nextUrl;
  const isPublic =
    PUBLIC_PATHS.includes(pathname) || PUBLIC_PREFIXES.some((p) => pathname.startsWith(p));

  const redirectTo = (path: string, params?: Record<string, string>) => {
    const target = request.nextUrl.clone();
    target.pathname = path;
    target.search = params ? `?${new URLSearchParams(params)}` : "";
    const redirect = NextResponse.redirect(target);
    // Keep any refreshed session cookies.
    response.cookies.getAll().forEach((c) => redirect.cookies.set(c));
    return redirect;
  };

  if (!isSignedIn && !isPublic) {
    return redirectTo("/sign-in", { next: pathname + search });
  }

  if (isSignedIn && request.cookies.has(CHILD_VIEW_COOKIE)) {
    if (ADULT_PREFIXES.some((p) => matches(pathname, p))) {
      return redirectTo("/kid");
    }
  }

  return response;
}
