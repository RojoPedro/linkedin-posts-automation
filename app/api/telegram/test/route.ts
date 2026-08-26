import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { sendTelegramApprovalNotification } from "@/lib/notifications/telegram";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Endpoint di test per verificare la connessione Telegram e inviare l'ultima bozza creata:
 * GET /api/telegram/test
 */
export async function GET(req: Request) {
  const env = process.env;
  const botToken = env.TELEGRAM_BOT_TOKEN?.trim();
  const chatId = env.TELEGRAM_CHAT_ID?.trim();

  if (!botToken || !chatId) {
    return NextResponse.json(
      {
        ok: false,
        error: "TELEGRAM_BOT_TOKEN o TELEGRAM_CHAT_ID non configurati nelle variabili d'ambiente di Vercel.",
        has_token: Boolean(botToken),
        has_chat_id: Boolean(chatId),
      },
      { status: 400 },
    );
  }

  const supabase = createServiceClient();

  // Trova la bozza più recente
  const { data: post, error } = await supabase
    .from("posts")
    .select("id, header_title, source_title, topic, meme_template_name, tldr")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error || !post) {
    return NextResponse.json({ ok: false, error: "Nessun post trovato nel database." }, { status: 404 });
  }

  const tldrFirst = Array.isArray(post.tldr) ? post.tldr[0] : "Sintesi pronta";

  const res = await sendTelegramApprovalNotification({
    postId: post.id,
    title: post.header_title || post.source_title || "Titolo Bozza",
    topic: post.topic || "tech",
    memeTemplateName: post.meme_template_name,
    tldrFirstPoint: tldrFirst,
  });

  return NextResponse.json({
    ok: res.ok,
    post_id: post.id,
    post_title: post.header_title || post.source_title,
    telegram_result: res,
    debug: {
      has_token: Boolean(botToken),
      chat_id: chatId,
    },
  });
}
