import { createServiceClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Gestisce la conferma Double Opt-in dell'utente:
 * /api/newsletter/confirm?token=...
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const token = url.searchParams.get("token");

  if (!token) {
    return new Response("Token mancante", { status: 400 });
  }

  const supabase = createServiceClient();
  const confirmedAt = new Date().toISOString();

  const { data, error } = await supabase
    .from("newsletter_subscribers")
    .update({
      status: "active",
      active: true,
      confirmed_at: confirmedAt,
    })
    .eq("confirmation_token", token)
    .select("email")
    .maybeSingle();

  if (error || !data) {
    return new Response(
      `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Link Scaduto</title><style>body{font-family:sans-serif;background:#0b0f17;color:#fff;display:flex;align-items:center;justify-content:center;height:100vh;margin:0;}div{text-align:center;padding:2.5rem;background:#161c28;border-radius:1rem;border:1px solid #273244;max-width:400px;}a{color:#10b981;text-decoration:none;font-weight:bold;margin-top:1.5rem;display:inline-block;}</style></head><body><div><h1>⚠️ Link non valido</h1><p>Questo link di conferma è scaduto o non è valido.</p><a href="/">Torna a Outlinked →</a></div></body></html>`,
      { headers: { "Content-Type": "text/html; charset=utf-8" } },
    );
  }

  return new Response(
    `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Iscrizione Confermata!</title><style>body{font-family:sans-serif;background:#0b0f17;color:#fff;display:flex;align-items:center;justify-content:center;height:100vh;margin:0;}div{text-align:center;padding:2.5rem;background:#161c28;border-radius:1rem;border:1px solid #273244;max-width:450px;}h1{color:#10b981;}p{color:#94a3b8;line-height:1.6;}a{background:#10b981;color:#fff;text-decoration:none;font-weight:600;padding:0.75rem 1.5rem;border-radius:0.5rem;margin-top:1.5rem;display:inline-block;}</style></head><body><div><h1>🎉 Iscrizione Confermata!</h1><p>Grazie per esserti unito a <strong>Outlinked</strong>.<br/>Da adesso riceverai l'analisi critica e il meme del giorno ogni mattina alle 08:00.</p><a href="/">Vai al Blog →</a></div></body></html>`,
    { headers: { "Content-Type": "text/html; charset=utf-8" } },
  );
}
