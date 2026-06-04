import { NextResponse } from "next/server";
import { z } from "zod";
import { isAuthenticated } from "@/lib/dashboard-auth";
import { createServiceClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const bodySchema = z.object({ status: z.enum(["pending", "draft"]) });

/**
 * Marca come letti tutti i post di un dato status (pending o draft).
 * Chiamato quando l'utente visita la sezione Idee o Draft -> azzera il badge.
 */
export async function POST(req: Request) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const json = await req.json().catch(() => null);
  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid body" }, { status: 400 });
  }

  const supabase = createServiceClient();
  const { error } = await supabase
    .from("posts")
    .update({ is_read: true })
    .eq("status", parsed.data.status)
    .eq("is_read", false);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
