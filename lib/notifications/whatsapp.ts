export interface SendWhatsAppApprovalArgs {
  postId: string;
  title: string;
  topic: string;
  memeTemplateName?: string | null;
  tldrFirstPoint?: string;
  recipientPhone?: string;
}

/**
 * Formatta e invia la notifica WhatsApp con:
 * 1. Dettagli del post (titolo, topic, meme, TL;DR)
 * 2. Link diretti a 1-click per approvazione istantanea
 * 3. Supporto per risposte testuali rapide ("1", "PUBBLICA", "2", ecc.)
 */
export async function sendWhatsAppApprovalNotification(
  args: SendWhatsAppApprovalArgs,
): Promise<{ ok: boolean; messageId?: string; error?: string }> {
  const env = process.env;
  const toPhone = args.recipientPhone || env.WHATSAPP_RECIPIENT_PHONE;
  const twilioAccountSid = env.TWILIO_ACCOUNT_SID;
  const twilioAuthToken = env.TWILIO_AUTH_TOKEN;
  const twilioFrom = env.TWILIO_WHATSAPP_FROM || "whatsapp:+14155238886"; // Sandbox default

  const appUrl =
    process.env.NEXT_PUBLIC_APP_URL ||
    (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "https://outlinked.vercel.app");

  const publishUrl = `${appUrl}/api/approval/action?action=publish&postId=${args.postId}`;
  const editUrl = `${appUrl}/drafts?id=${args.postId}`;
  const rejectUrl = `${appUrl}/api/approval/action?action=reject&postId=${args.postId}`;
  const ignoreUrl = `${appUrl}/api/approval/action?action=ignore&postId=${args.postId}`;

  const messageBody = `🚨 *Nuovo Post del Giorno Pronto per Outlinked*

📌 *Titolo:* ${args.title}
📂 *Categoria:* #${args.topic}
🖼️ *Meme:* ${args.memeTemplateName || "Meme Custom"}
⚡ *TL;DR:* ${args.tldrFirstPoint || "Sintesi pronta"}

*SCEGLI UN'AZIONE (1 Click):*
🟢 *1. Pubblica Subito:*
${publishUrl}

📝 *2. Modifica nell'Editor:*
${editUrl}

🔴 *3. Scarta:*
${rejectUrl}

⏸️ *4. Ignora:*
${ignoreUrl}

_(Puoi anche rispondere a questo messaggio con 1, 2, 3 o 4)_`;

  if (!twilioAccountSid || !twilioAuthToken || !toPhone) {
    console.log(
      "WhatsApp API non configurata (servono TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN e WHATSAPP_RECIPIENT_PHONE in .env).",
    );
    return { ok: false, error: "WhatsApp credentials not configured" };
  }

  const formattedTo = toPhone.startsWith("whatsapp:") ? toPhone : `whatsapp:${toPhone}`;

  try {
    const authHeader = "Basic " + Buffer.from(`${twilioAccountSid}:${twilioAuthToken}`).toString("base64");
    const body = new URLSearchParams();
    body.append("From", twilioFrom);
    body.append("To", formattedTo);
    body.append("Body", messageBody);

    const res = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${twilioAccountSid}/Messages.json`,
      {
        method: "POST",
        headers: {
          Authorization: authHeader,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: body.toString(),
      },
    );

    const data = await res.json();
    if (!res.ok) {
      console.error("Errore Twilio WhatsApp:", data);
      return { ok: false, error: data.message || "Twilio error" };
    }

    return { ok: true, messageId: data.sid };
  } catch (err) {
    console.error("Errore invio WhatsApp:", err);
    return { ok: false, error: String(err) };
  }
}
