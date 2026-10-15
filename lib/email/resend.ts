import { Resend } from "resend";
import { serverEnv } from "@/lib/env";
import type { BlogPost } from "@/lib/blog";

function getResendClient(): Resend | null {
  const env = serverEnv();
  if (!env.RESEND_API_KEY) {
    return null;
  }
  return new Resend(env.RESEND_API_KEY);
}

/**
 * Invia l'email transazionale di Double Opt-in con link di conferma univoco.
 */
export async function sendConfirmationEmail(
  recipientEmail: string,
  token: string,
): Promise<{ ok: boolean; error?: string }> {
  const resend = getResendClient();
  const env = serverEnv();
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "https://www.pedrorojo.com";
  const confirmUrl = `${baseUrl}/api/newsletter/confirm?token=${token}`;

  if (!resend) {
    console.log(
      `[Resend Simulation] Email di conferma per ${recipientEmail}: ${confirmUrl}`,
    );
    return { ok: true };
  }

  const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Conferma la tua iscrizione a Outlinked</title>
</head>
<body style="margin: 0; padding: 0; background-color: #0b0f17; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #f1f5f9;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #0b0f17; padding: 40px 10px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" style="max-width: 540px; background-color: #161c28; border: 1px solid #273244; border-radius: 16px; padding: 32px; text-align: left;">
          <tr>
            <td>
              <div style="display: inline-block; background-color: #1c79c4; color: #ffffff; font-weight: 900; font-size: 11px; padding: 4px 8px; border-radius: 6px; margin-bottom: 20px;">
                OUTLINKED
              </div>
              <h1 style="color: #ffffff; font-size: 22px; font-weight: 700; margin: 0 0 16px 0; line-height: 1.3;">
                Conferma la tua iscrizione
              </h1>
              <p style="color: #94a3b8; font-size: 14px; line-height: 1.6; margin: 0 0 24px 0;">
                È stata richiesta l'iscrizione alla newsletter di <strong>Outlinked</strong> con questo indirizzo email. Per ricevere ogni mattina alle 08:00 il meme e l'analisi critica del giorno, conferma la tua iscrizione con un click:
              </p>
              <div style="text-align: center; margin: 30px 0;">
                <!--[if mso]>
                <v:roundrect xmlns:v="urn:schemas-microsoft-com:vml" xmlns:w="urn:schemas-microsoft-com:office:word" href="${confirmUrl}" style="height:46px;v-text-anchor:middle;width:240px;" arcsize="20%" stroke="f" fillcolor="#10b981">
                <w:anchorlock/>
                <center>
                <![endif]-->
                <a href="${confirmUrl}" style="background-color: #10b981; color: #ffffff; display: inline-block; font-size: 14px; font-weight: 600; text-decoration: none; padding: 14px 28px; border-radius: 8px; box-shadow: 0 4px 12px rgba(16, 185, 129, 0.25);">
                  ✅ Conferma la mia Iscrizione
                </a>
                <!--[if mso]>
                </center>
                </v:roundrect>
                <![endif]-->
              </div>
              <p style="color: #64748b; font-size: 12px; line-height: 1.5; margin: 24px 0 0 0; border-top: 1px solid #273244; padding-top: 16px;">
                🔒 <strong>Privacy & Sicurezza:</strong> Se non sei stato tu a richiedere l'iscrizione, ignora semplicemente questa email. Nessun dato verrà salvato e non riceverai altri messaggi.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `;

  try {
    const fromAddress = env.RESEND_FROM_EMAIL || "Outlinked <onboarding@resend.dev>";
    let res = await resend.emails.send({
      from: fromAddress,
      to: recipientEmail,
      subject: "👉 Conferma la tua iscrizione a Outlinked",
      html,
    });

    if (res.error && fromAddress !== "Outlinked <onboarding@resend.dev>") {
      console.warn(
        "Invio con dominio custom fallito (dominio non ancora verificato?), riprovo con onboarding@resend.dev:",
        res.error.message,
      );
      res = await resend.emails.send({
        from: "Outlinked <onboarding@resend.dev>",
        to: recipientEmail,
        subject: "👉 Conferma la tua iscrizione a Outlinked",
        html,
      });
    }

    if (res.error) {
      console.error("Resend error:", res.error);
      return { ok: false, error: res.error.message };
    }

    return { ok: true };
  } catch (err) {
    console.error("Resend sendConfirmationEmail error:", err);
    return { ok: false, error: String(err) };
  }
}

/**
 * Invia l'edizione del giorno della newsletter a un iscritto con link di disiscrizione 1-click.
 */
export async function sendDailyNewsletterEmail(
  recipientEmail: string,
  token: string,
  post: BlogPost,
): Promise<{ ok: boolean; error?: string }> {
  const resend = getResendClient();
  const env = serverEnv();
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "https://www.pedrorojo.com";
  const postUrl = `${baseUrl}/blog/${post.id}`;
  const unsubscribeUrl = `${baseUrl}/api/newsletter/unsubscribe?token=${token}`;

  if (!resend) {
    console.log(`[Resend Simulation] Daily newsletter per ${recipientEmail}: ${postUrl}`);
    return { ok: true };
  }

  const cleanTitle = (post.header_title || post.source_title || "Outlinked Digest").replace(
    /\[\[(.+?)\]\]/g,
    "$1",
  );

  const topicAccent = post.topic.toLowerCase() === "finance" || post.topic.toLowerCase() === "finanza"
    ? "#10b981"
    : post.topic.toLowerCase() === "growth" || post.topic.toLowerCase() === "crescita"
    ? "#a855f7"
    : "#38bdf8";

  const tldrHtml = (post.tldr || [])
    .map(
      (item) =>
        `<li style="margin-bottom: 8px; color: #cbd5e1; font-size: 13px; line-height: 1.5;"><span style="color: ${topicAccent}; font-weight: bold; margin-right: 6px;">•</span>${item}</li>`,
    )
    .join("");

  const pollQuestion = post.poll_question || "Cosa ne pensi di questa novità?";

  const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${cleanTitle}</title>
</head>
<body style="margin: 0; padding: 0; background-color: #0b0f17; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #f1f5f9;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #0b0f17; padding: 24px 10px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" style="max-width: 540px; background-color: #161c28; border: 1px solid #273244; border-radius: 16px; padding: 28px 24px; text-align: left; box-shadow: 0 10px 25px rgba(0,0,0,0.3);">
          <tr>
            <td>
              <!-- Header Top Bar -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-bottom: 20px;">
                <tr>
                  <td align="left" style="vertical-align: middle;">
                    <div style="display: inline-block; background-color: #1c79c4; color: #ffffff; font-weight: 900; font-size: 11px; padding: 4px 8px; border-radius: 6px; letter-spacing: 0.5px;">
                      OUTLINKED
                    </div>
                  </td>
                  <td align="right" style="vertical-align: middle;">
                    <span style="display: inline-block; background-color: ${topicAccent}20; color: ${topicAccent}; border: 1px solid ${topicAccent}40; font-size: 10px; font-weight: 700; text-transform: uppercase; padding: 3px 8px; border-radius: 9999px; letter-spacing: 0.5px;">
                      #${post.topic}
                    </span>
                  </td>
                </tr>
              </table>

              <!-- Main Title -->
              <h1 style="color: #ffffff; font-size: 20px; font-weight: 800; margin: 0 0 8px 0; line-height: 1.35; letter-spacing: -0.3px;">
                ${cleanTitle}
              </h1>
              ${
                post.header_subtitle
                  ? `<p style="color: #94a3b8; font-size: 13px; line-height: 1.5; margin: 0 0 18px 0;">${post.header_subtitle}</p>`
                  : ""
              }

              <!-- Featured Meme Image -->
              ${
                post.meme_image_url
                  ? `<div style="text-align: center; margin: 18px 0 20px 0; background-color: #0b0f17; border-radius: 12px; padding: 12px; border: 1px solid #273244;">
                      <img src="${post.meme_image_url}" alt="Outlinked Meme" style="max-width: 100%; height: auto; border-radius: 8px; display: block; margin: 0 auto;" />
                    </div>`
                  : ""
              }

              <!-- TL;DR in 30 Seconds Box -->
              ${
                tldrHtml
                  ? `<div style="background-color: #0e1420; border-left: 3px solid ${topicAccent}; border-radius: 8px; padding: 14px 16px; margin: 18px 0;">
                      <div style="font-size: 11px; font-weight: 800; text-transform: uppercase; color: ${topicAccent}; margin-bottom: 8px; letter-spacing: 0.5px;">
                        ⚡ In 30 Secondi (TL;DR)
                      </div>
                      <ul style="margin: 0; padding-left: 4px; list-style-type: none;">
                        ${tldrHtml}
                      </ul>
                    </div>`
                  : ""
              }

              <!-- Takeaway / Teaser Box -->
              ${
                post.takeaway
                  ? `<div style="background-color: #131926; border: 1px solid #273244; border-radius: 8px; padding: 12px 14px; margin: 16px 0;">
                      <div style="color: #ffffff; font-size: 12px; font-weight: 700; margin-bottom: 4px;">
                        🎯 Cosa significa per te:
                      </div>
                      <p style="color: #94a3b8; font-size: 12px; margin: 0; line-height: 1.5;">${post.takeaway}</p>
                    </div>`
                  : ""
              }

              <!-- Community Poll Teaser -->
              <div style="background-color: #0e1420; border: 1px dashed #273244; border-radius: 8px; padding: 12px 14px; margin: 16px 0; text-align: center;">
                <span style="color: #94a3b8; font-size: 11px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.5px;">
                  📊 Sondaggio del Giorno
                </span>
                <p style="color: #f1f5f9; font-size: 13px; font-weight: 600; margin: 6px 0 0 0;">
                  "${pollQuestion}"
                </p>
              </div>

              <!-- Primary Call To Action Button -->
              <div style="text-align: center; margin: 26px 0 16px 0;">
                <!--[if mso]>
                <v:roundrect xmlns:v="urn:schemas-microsoft-com:vml" xmlns:w="urn:schemas-microsoft-com:office:word" href="${postUrl}" style="height:46px;v-text-anchor:middle;width:280px;" arcsize="18%" stroke="f" fillcolor="#1c79c4">
                <w:anchorlock/>
                <center>
                <![endif]-->
                <a href="${postUrl}" style="background-color: #1c79c4; color: #ffffff; display: inline-block; font-size: 13px; font-weight: 700; text-decoration: none; padding: 13px 28px; border-radius: 8px; box-shadow: 0 4px 14px rgba(28, 121, 196, 0.35); letter-spacing: 0.2px;">
                  Leggi l'Analisi Completa & Vota →
                </a>
                <!--[if mso]>
                </center>
                </v:roundrect>
                <![endif]-->
              </div>

              <!-- Footer & Unsubscribe -->
              <div style="border-top: 1px solid #273244; padding-top: 16px; margin-top: 24px; text-align: center; font-size: 11px; color: #64748b; line-height: 1.6;">
                Ricevi questa email perché sei iscritto alla newsletter quotidiana di <a href="${baseUrl}" style="color: #94a3b8; text-decoration: underline;">Outlinked</a>.<br />
                Non vuoi più ricevere questi aggiornamenti? 
                <a href="${unsubscribeUrl}" style="color: #ef4444; text-decoration: underline; margin-left: 2px;">
                  Disiscriviti con 1 click
                </a>
              </div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `;

  try {
    const fromAddress = env.RESEND_FROM_EMAIL || "Outlinked <onboarding@resend.dev>";
    let res = await resend.emails.send({
      from: fromAddress,
      to: recipientEmail,
      subject: `☕ Outlinked: ${cleanTitle}`,
      html,
    });

    if (res.error && fromAddress !== "Outlinked <onboarding@resend.dev>") {
      res = await resend.emails.send({
        from: "Outlinked <onboarding@resend.dev>",
        to: recipientEmail,
        subject: `☕ Outlinked: ${cleanTitle}`,
        html,
      });
    }

    if (res.error) {
      return { ok: false, error: res.error.message };
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: String(err) };
  }
}
