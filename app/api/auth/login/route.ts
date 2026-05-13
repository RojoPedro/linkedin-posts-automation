import { NextResponse } from "next/server";
import { z } from "zod";
import { setPasswordSession, verifyPassword } from "@/lib/dashboard-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const bodySchema = z.object({
  password: z.string().min(1),
  next: z.string().optional(),
});

/**
 * Legacy password login. Mantenuto per backward compat: se DASHBOARD_PASSWORD
 * e' settata e l'utente non vuole o non puo' usare Google OAuth.
 */
export async function POST(req: Request) {
  const json = await req.json().catch(() => null);
  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid body" }, { status: 400 });
  }

  if (!verifyPassword(parsed.data.password)) {
    return NextResponse.json({ error: "password errata" }, { status: 401 });
  }

  const next = sanitizeNext(parsed.data.next);
  const res = NextResponse.json({ ok: true, next });
  setPasswordSession(res);
  return res;
}

function sanitizeNext(next: string | undefined): string {
  if (!next) return "/";
  if (!next.startsWith("/")) return "/";
  if (next.startsWith("//")) return "/";
  return next;
}
