import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { publishToLinkedInIfConnected } from "@/lib/linkedin";
import { getBlogPost } from "@/lib/blog";
import { broadcastDailyNewsletter } from "@/lib/email/dispatcher";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  const update = await req.json().catch(() => null);

  if (!update || !botToken) {
    return NextResponse.json({ ok: true });
  }

  const callbackQuery = update.callback_query;
  if (!callbackQuery) {
    return NextResponse.json({ ok: true });
  }

  const queryId = callbackQuery.id;
  const data = callbackQuery.data as string; // formato: 'pub:<postId>' | 'rej:<postId>' | 'ign:<postId>'
  const chatId = callbackQuery.message?.chat?.id;
  const messageId = callbackQuery.message?.message_id;

  const [action, postId] = data.split(":");

  if (!action || !postId) {
    await answerCallback(botToken, queryId, "Azione non riconosciuta");
    return NextResponse.json({ ok: true });
  }

  const supabase = createServiceClient();

  if (action === "pub") {
    // 1. Pubblica sul Blog
    const publishedAt = new Date().toISOString();
    const { error: updateErr } = await supabase
      .from("posts")
      .update({ status: "published", published_at: publishedAt })
      .eq("id", postId);

    if (updateErr) {
      await answerCallback(botToken, queryId, `Errore pubblicazione: ${updateErr.message}`);
      return NextResponse.json({ ok: true });
    }

    // 2. Prova pubblicazione su LinkedIn se collegato
    try {
      await publishToLinkedInIfConnected(postId);
    } catch (e) {
      console.warn("LinkedIn publish notice:", e);
    }

    // 3. Spedisci la newsletter agli iscritti confermati
    try {
      const blogPost = await getBlogPost(postId);
      if (blogPost) {
        await broadcastDailyNewsletter(blogPost);
      }
    } catch (e) {
      console.warn("Newsletter broadcast notice:", e);
    }

    const appUrl =
      process.env.NEXT_PUBLIC_APP_URL ||
      (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "https://pedrorojo.com");

    await answerCallback(botToken, queryId, "✅ Post pubblicato con successo su Outlinked!");
    await editMessage(
      botToken,
      chatId,
      messageId,
      `✅ *POST PUBBLICATO SU OUTLINKED*\n\n📅 Data: ${new Date().toLocaleDateString("it-IT")}\n🔗 [Leggi online](${appUrl}/blog/${postId})`,
    );
  } else if (action === "rej") {
    await supabase.from("posts").update({ status: "archived" }).eq("id", postId);
    await answerCallback(botToken, queryId, "❌ Post scartato e archiviato.");
    await editMessage(
      botToken,
      chatId,
      messageId,
      `❌ *Post scartato e archiviato.*\n\nID Post: \`${postId}\``,
    );
  } else if (action === "ign") {
    await answerCallback(botToken, queryId, "⏸️ Nessuna azione eseguita. Il post rimane in bozza.");
    await editMessage(
      botToken,
      chatId,
      messageId,
      `⏸️ *Post ignorato per oggi (rimane in bozza).*\n\nID Post: \`${postId}\``,
    );
  }

  return NextResponse.json({ ok: true });
}

async function answerCallback(botToken: string, callbackQueryId: string, text: string) {
  try {
    await fetch(`https://api.telegram.org/bot${botToken}/answerCallbackQuery`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ callback_query_id: callbackQueryId, text, show_alert: true }),
    });
  } catch (err) {
    console.error("answerCallback error:", err);
  }
}

async function editMessage(
  botToken: string,
  chatId: number | string,
  messageId: number | string,
  text: string,
) {
  try {
    await fetch(`https://api.telegram.org/bot${botToken}/editMessageText`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        message_id: messageId,
        text,
        parse_mode: "Markdown",
      }),
    });
  } catch (err) {
    console.error("editMessage error:", err);
  }
}
