import { NextResponse } from "next/server";
import { setEmailSession } from "@/lib/dashboard-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/auth/dev
 * Endpoint per autenticazione istantanea in ambiente di sviluppo locale (NODE_ENV === "development").
 */
export async function GET(req: Request) {
  if (process.env.NODE_ENV !== "development") {
    return NextResponse.json({ error: "Disponibile solo in ambiente di sviluppo" }, { status: 404 });
  }

  const url = new URL(req.url);
  const next = url.searchParams.get("next") || "/drafts";
  const target = new URL(next, url.origin);

  const adminEmail =
    (process.env.ADMIN_EMAILS ?? "").split(",")[0]?.trim().toLowerCase() ||
    "pedro@outlinked.it";

  const res = NextResponse.redirect(target);
  setEmailSession(res, adminEmail);
  return res;
}
