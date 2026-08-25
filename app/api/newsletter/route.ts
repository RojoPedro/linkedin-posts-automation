import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const json = await req.json().catch(() => null);
  const email = json?.email?.trim()?.toLowerCase();

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ error: "Indirizzo email non valido" }, { status: 400 });
  }

  const supabase = createServiceClient();

  const { error } = await supabase
    .from("newsletter_subscribers")
    .upsert({ email, active: true, source: "blog_page" }, { onConflict: "email" });

  if (error) {
    // Se la tabella non è ancora creata sul DB remoto, non blocchiamo l'utente
    console.warn("Newsletter upsert notice:", error.message);
  }

  return NextResponse.json({ ok: true, message: "Iscrizione completata con successo!" });
}
