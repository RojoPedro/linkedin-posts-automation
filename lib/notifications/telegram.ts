export interface SendApprovalNotificationArgs {
  postId: string;
  title: string;
  topic: string;
  memeTemplateName?: string | null;
  tldrFirstPoint?: string;
  dashboardUrl?: string;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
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
  const botToken = env.TELEGRAM_BOT_TOKEN?.trim();
  const chatId = env.TELEGRAM_CHAT_ID?.trim();

  if (!botToken || !chatId) {
    console.warn(
      "Telegram Bot non configurato (TELEGRAM_BOT_TOKEN o TELEGRAM_CHAT_ID mancanti su Vercel/env). Salto notifica.",
    );
    return { ok: false, error: "Telegram bot token or chat ID missing" };
  }

  const appUrl =
    process.env.NEXT_PUBLIC_APP_URL ||
    (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "https://www.pedrorojo.com");

  const editUrl = `${appUrl}/drafts?id=${args.postId}`;

  const cleanTitle = args.title.replace(/\[\[(.+?)\]\]/g, "$1");

  const messageHtml = `🚨 <b>Nuovo Post del Giorno Pronto per Outlinked</b>

📌 <b>Titolo:</b> ${escapeHtml(cleanTitle)}
📂 <b>Categoria:</b> #${escapeHtml(args.topic)}
🖼️ <b>Meme:</b> ${escapeHtml(args.memeTemplateName || "Meme Custom")}
⚡ <b>TL;DR:</b> ${escapeHtml(args.tldrFirstPoint || "Sintesi pronta")}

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
    // 1. Prova con HTML formattato
    let res = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text: messageHtml,
        parse_mode: "HTML",
        reply_markup: { inline_keyboard: inlineKeyboard },
      }),
    });

    let data = await res.json();

    // 2. Se fallisce per parsing HTML, ritenta in testo piano puro (infallibile)
    if (!data.ok) {
      console.warn("Invio Telegram HTML fallito, riprovo in testo piano:", data.description);
      const plainText = `🚨 Nuovo Post del Giorno Pronto per Outlinked\n\n📌 Titolo: ${cleanTitle}\n📂 Categoria: #${args.topic}\n🖼️ Meme: ${args.memeTemplateName || "Meme Custom"}\n⚡ TL;DR: ${args.tldrFirstPoint || "Sintesi pronta"}\n\nCosa desideri fare?`;

      res = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: chatId,
          text: plainText,
          reply_markup: { inline_keyboard: inlineKeyboard },
        }),
      });

      data = await res.json();
    }

    if (!data.ok) {
      console.error("Errore Telegram API definitivo:", data);
      return { ok: false, error: data.description };
    }

    return { ok: true, messageId: data.result?.message_id };
  } catch (err) {
    console.error("Errore chiamata Telegram:", err);
    return { ok: false, error: String(err) };
  }
}
