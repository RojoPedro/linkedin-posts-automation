import { NextResponse } from "next/server";
import { clearAllSessions } from "@/lib/dashboard-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST() {
  const res = NextResponse.json({ ok: true });
  clearAllSessions(res);
  return res;
}
