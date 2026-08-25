import { serverEnv } from "@/lib/env";

export interface SendApprovalNotificationArgs {
  postId: string;
  title: string;
  topic: string;
  memeTemplateName?: string | null;
  tldrFirstPoint?: string;
  dashboardUrl?: string;
}

/**
 * Invia una notifica interattiva a Telegram con i 4 tasti d'azione:
 * 1. [✅ Pubblica] (Callback)
 * 2. [📝 Modifica] (Link Web diretto alla Dashboard)
 * 3. [❌ Scarta] (Callback)
 * 4. [⏸️ Ignora] (Callback)
 */
export async function sendTelegramApprovalNotification(
  args: SendApprovalNotificationArgs,
): Promise<{ ok: boolean; messageId?: number; error?: string }> {
  const env = process.env;
  const botToken = env.TELEGRAM_BOT_TOKEN;
  const chatId = env.TELEGRAM_CHAT_ID;

  if (!botToken || !chatId) {
    console.log(
      "Telegram Bot non configurato (imposta TELEGRAM_BOT_TOKEN e TELEGRAM_CHAT_ID in .env.local). Salto notifica.",
    );
    return { ok: false, error: "Telegram bot token or chat ID missing" };
  }

  const appUrl =
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "https://outlinked.vercel.app";

  const editUrl = `${appUrl}/drafts?id=${args.postId}`;

  const messageText = `🚨 *Nuovo Post del Giorno Pronto per Outlinked*

📌 *Titolo:* ${args.title}
📂 *Categoria:* #${args.topic}
🖼️ *Meme:* ${args.memeTemplateName || "Meme Custom"}
⚡ *TL;DR:* ${args.tldrFirstPoint || "Sintesi pronta"}

Cosa desideri fare?`;

  const inlineKeyboard = [
    [
      { text: "✅ Pubblica Subito", callback_data: `pub:${args.postId}` },
      { text: "📝 Modifica", url: editUrl },
    ],
    [
      { text: "❌ Scarta", callback_data: `rej:${args.postId}` },
      { text: "⏸️ Ignora", callback_data: `ign:${args.postId}` },
    ],
  ];

  try {
    const res = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text: messageText,
        parse_mode: "Markdown",
        reply_markup: { inline_keyboard: inlineKeyboard },
      }),
    });

    const data = await res.json();
    if (!data.ok) {
      console.error("Telegram API error:", data);
      return { ok: false, error: data.description };
    }

    return { ok: true, messageId: data.result?.message_id };
  } catch (err) {
    console.error("Errore chiamata Telegram:", err);
    return { ok: false, error: String(err) };
  }
}
