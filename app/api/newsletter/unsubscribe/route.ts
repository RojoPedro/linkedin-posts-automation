import { createServiceClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Gestisce la disiscrizione a 1 click:
 * /api/newsletter/unsubscribe?token=...
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const token = url.searchParams.get("token");

  if (!token) {
    return new Response("Token mancante", { status: 400 });
  }

  const supabase = createServiceClient();
  const unsubscribedAt = new Date().toISOString();

  const { data, error } = await supabase
    .from("newsletter_subscribers")
    .update({
      status: "unsubscribed",
      active: false,
      unsubscribed_at: unsubscribedAt,
    })
    .eq("confirmation_token", token)
    .select("email")
    .maybeSingle();

  if (error || !data) {
    return new Response(
      `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Errore</title><style>body{font-family:sans-serif;background:#0b0f17;color:#fff;display:flex;align-items:center;justify-content:center;height:100vh;margin:0;}div{text-align:center;padding:2.5rem;background:#161c28;border-radius:1rem;border:1px solid #273244;max-width:400px;}a{color:#10b981;text-decoration:none;font-weight:bold;margin-top:1.5rem;display:inline-block;}</style></head><body><div><h1>⚠️ Link non valido</h1><p>Non è stato possibile elaborare la richiesta.</p><a href="/">Torna a Outlinked →</a></div></body></html>`,
      { headers: { "Content-Type": "text/html; charset=utf-8" } },
    );
  }

  return new Response(
    `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Disiscrizione Confermata</title><style>body{font-family:sans-serif;background:#0b0f17;color:#fff;display:flex;align-items:center;justify-content:center;height:100vh;margin:0;}div{text-align:center;padding:2.5rem;background:#161c28;border-radius:1rem;border:1px solid #273244;max-width:450px;}h1{color:#94a3b8;}p{color:#64748b;line-height:1.6;}a{color:#10b981;text-decoration:none;font-weight:600;margin-top:1.5rem;display:inline-block;}</style></head><body><div><h1>Disiscrizione Confermata</h1><p>Sei stato disiscritto con successo.<br/>Non riceverai più le email da Outlinked.</p><a href="/">Torna a Outlinked →</a></div></body></html>`,
    { headers: { "Content-Type": "text/html; charset=utf-8" } },
  );
}
