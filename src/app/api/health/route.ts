import { NextResponse } from "next/server";

/** Liveness check for uptime monitors. Does not touch the database or expose config. */
export function GET() {
  return NextResponse.json({ status: "ok" }, { headers: { "Cache-Control": "no-store" } });
}
