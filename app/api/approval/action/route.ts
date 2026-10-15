import { createServiceClient } from "@/lib/supabase/server";
import { executeUnifiedPostPublish } from "@/lib/publishing";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Endpoint per azioni a 1 click dirette (ad es. da link in messaggi WhatsApp, email o browser):
 * Esempio: /api/approval/action?action=publish&postId=...
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const action = url.searchParams.get("action");
  const postId = url.searchParams.get("postId");

  if (!action || !postId) {
    return new Response("Parametri mancanti: servono action e postId", { status: 400 });
  }

  const supabase = createServiceClient();

  if (action === "publish") {
    try {
      const result = await executeUnifiedPostPublish(postId);

      let channels = "Online su Outlinked e inviato agli iscritti.";
      if (result.urn && result.instagram?.published) {
        channels = "Online su Outlinked, LinkedIn (carosello PDF) e Instagram!";
      } else if (result.urn) {
        channels = "Online su Outlinked e LinkedIn (carosello PDF).";
      } else if (result.instagram?.published) {
        channels = "Online su Outlinked e Instagram.";
      }

      return new Response(
        `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Pubblicato!</title><style>body{font-family:sans-serif;background:#0b0f17;color:#fff;display:flex;align-items:center;justify-content:center;height:100vh;margin:0;}div{text-align:center;padding:2rem;background:#161c28;border-radius:1rem;border:1px solid #273244;}a{color:#10b981;text-decoration:none;font-weight:bold;margin-top:1rem;display:inline-block;}</style></head><body><div><h1>✅ Post Pubblicato con Successo!</h1><p>${channels}</p><a href="/blog/${postId}">Visualizza sul Blog →</a></div></body></html>`,
        { headers: { "Content-Type": "text/html; charset=utf-8" } },
      );
    } catch (pubErr) {
      const errMsg = pubErr instanceof Error ? pubErr.message : String(pubErr);
      return new Response(`Errore pubblicazione: ${errMsg}`, { status: 500 });
    }
  }

  if (action === "reject") {
    await supabase.from("posts").update({ status: "archived" }).eq("id", postId);
    return new Response(
      `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Scartato</title><style>body{font-family:sans-serif;background:#0b0f17;color:#fff;display:flex;align-items:center;justify-content:center;height:100vh;margin:0;}div{text-align:center;padding:2rem;background:#161c28;border-radius:1rem;border:1px solid #273244;}</style></head><body><div><h1>❌ Post Scartato</h1><p>Il post è stato archiviato.</p></div></body></html>`,
      { headers: { "Content-Type": "text/html; charset=utf-8" } },
    );
  }

  if (action === "ignore") {
    return new Response(
      `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Ignorato</title><style>body{font-family:sans-serif;background:#0b0f17;color:#fff;display:flex;align-items:center;justify-content:center;height:100vh;margin:0;}div{text-align:center;padding:2rem;background:#161c28;border-radius:1rem;border:1px solid #273244;}</style></head><body><div><h1>⏸️ Nessuna Azione</h1><p>Il post rimane in bozza per eventuali modifiche future.</p></div></body></html>`,
      { headers: { "Content-Type": "text/html; charset=utf-8" } },
    );
  }

  return new Response("Azione non supportata", { status: 400 });
}
