import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { publishToLinkedInIfConnected } from "@/lib/linkedin";
import { getBlogPost } from "@/lib/blog";
import { broadcastDailyNewsletter } from "@/lib/email/dispatcher";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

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
    const publishedAt = new Date().toISOString();
    const { error } = await supabase
      .from("posts")
      .update({ status: "published", published_at: publishedAt })
      .eq("id", postId);

    if (error) {
      return new Response(`Errore pubblicazione: ${error.message}`, { status: 500 });
    }

    try {
      await publishToLinkedInIfConnected(postId);
    } catch (e) {
      console.warn("LinkedIn publish warning:", e);
    }

    try {
      const blogPost = await getBlogPost(postId);
      if (blogPost) {
        await broadcastDailyNewsletter(blogPost);
      }
    } catch (e) {
      console.warn("Newsletter broadcast warning:", e);
    }

    return new Response(
      `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Pubblicato!</title><style>body{font-family:sans-serif;background:#0b0f17;color:#fff;display:flex;align-items:center;justify-content:center;height:100vh;margin:0;}div{text-align:center;padding:2rem;background:#161c28;border-radius:1rem;border:1px solid #273244;}a{color:#10b981;text-decoration:none;font-weight:bold;margin-top:1rem;display:inline-block;}</style></head><body><div><h1>✅ Post Pubblicato con Successo!</h1><p>Il post è ora online su Outlinked e inviato agli iscritti.</p><a href="/blog/${postId}">Visualizza sul Blog →</a></div></body></html>`,
      { headers: { "Content-Type": "text/html; charset=utf-8" } },
    );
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
