import { createServiceClient } from "@/lib/supabase/server";
import { executeUnifiedPostPublish } from "@/lib/publishing";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Webhook per risposte WhatsApp in arrivo da Twilio.
 * Gestisce risposte testuali rapide:
 * - "1" o "pubblica" -> Pubblica l'ultimo draft (LinkedIn carosello PDF, Blog, Instagram carosello, Newsletter)
 * - "2" o "modifica" -> Invia il link di modifica
 * - "3" o "scarta"   -> Archivia il draft
 * - "4" o "ignora"   -> Non fa nulla
 */
export async function POST(req: Request) {
  const formData = await req.formData().catch(() => null);
  const text = (formData?.get("Body") as string | null)?.trim()?.toLowerCase();

  if (!text) {
    return new Response("<Response></Response>", {
      headers: { "Content-Type": "text/xml" },
    });
  }

  const supabase = createServiceClient();

  // Trova l'ultimo draft non ancora pubblicato
  const { data: draft } = await supabase
    .from("posts")
    .select("id, header_title, source_title")
    .eq("status", "draft")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!draft) {
    return twimlResponse("Non ci sono bozze in attesa di approvazione al momento.");
  }

  const appUrl =
    process.env.NEXT_PUBLIC_APP_URL ||
    (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "https://pedrorojo.com");

  if (text === "1" || text.includes("pubblica") || text.includes("conferma") || text.includes("si")) {
    try {
      const result = await executeUnifiedPostPublish(draft.id);
      let details = "";
      if (result.urn) details += "\n💼 Pubblicato su LinkedIn (Carosello PDF)";
      if (result.instagram?.published) details += "\n📸 Pubblicato su Instagram";

      return twimlResponse(
        `✅ Post PUBBLICATO con successo!${details}\n\n🔗 Leggi online: ${appUrl}/blog/${draft.id}`,
      );
    } catch (pubErr) {
      const errMsg = pubErr instanceof Error ? pubErr.message : String(pubErr);
      return twimlResponse(`❌ Errore durante la pubblicazione: ${errMsg}`);
    }
  }

  if (text === "2" || text.includes("modifica") || text.includes("edit")) {
    return twimlResponse(`📝 Ecco il link per modificare la bozza:\n${appUrl}/drafts?id=${draft.id}`);
  }

  if (text === "3" || text.includes("scarta") || text.includes("elimina") || text.includes("no")) {
    await supabase.from("posts").update({ status: "archived" }).eq("id", draft.id);
    return twimlResponse("❌ Bozza scartata e archiviata.");
  }

  if (text === "4" || text.includes("ignora") || text.includes("skip")) {
    return twimlResponse("⏸️ Bozza ignorata per oggi (rimane disponibile nella dashboard).");
  }

  return twimlResponse(
    "Comando non riconosciuto. Rispondi con:\n1 (Pubblica)\n2 (Modifica)\n3 (Scarta)\n4 (Ignora)",
  );
}

function twimlResponse(message: string) {
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Message>${escapeXml(message)}</Message>
</Response>`;
  return new Response(xml, {
    headers: { "Content-Type": "text/xml; charset=utf-8" },
  });
}

function escapeXml(unsafe: string) {
  return unsafe.replace(/[<>&'"]/g, (c) => {
    switch (c) {
      case "<":
        return "&lt;";
      case ">":
        return "&gt;";
      case "&":
        return "&amp;";
      case "'":
        return "&apos;";
      case '"':
        return "&quot;";
      default:
        return c;
    }
  });
}
