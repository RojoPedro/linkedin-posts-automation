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
    let fromAddress = env.RESEND_FROM_EMAIL || "Outlinked <onboarding@resend.dev>";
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

  const tldrHtml = (post.tldr || [])
    .map(
      (item) =>
        `<li style="margin-bottom: 8px; color: #cbd5e1; font-size: 13px; line-height: 1.5;">${item}</li>`,
    )
    .join("");

  const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${cleanTitle}</title>
</head>
<body style="margin: 0; padding: 0; background-color: #0b0f17; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #f1f5f9;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #0b0f17; padding: 30px 10px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" style="max-width: 580px; background-color: #161c28; border: 1px solid #273244; border-radius: 16px; padding: 28px; text-align: left;">
          <tr>
            <td>
              <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px;">
                <span style="background-color: #1c79c4; color: #ffffff; font-weight: 900; font-size: 10px; padding: 3px 7px; border-radius: 4px;">
                  OUTLINKED DAILY
                </span>
                <span style="color: #94a3b8; font-size: 11px; text-transform: uppercase; font-weight: 600; letter-spacing: 0.5px;">
                  #${post.topic}
                </span>
              </div>

              <h1 style="color: #ffffff; font-size: 20px; font-weight: 700; margin: 0 0 8px 0; line-height: 1.3;">
                ${cleanTitle}
              </h1>
              ${
                post.header_subtitle
                  ? `<p style="color: #94a3b8; font-size: 13px; margin: 0 0 20px 0;">${post.header_subtitle}</p>`
                  : ""
              }

              ${
                post.meme_image_url
                  ? `<div style="text-align: center; margin: 20px 0;">
                      <img src="${post.meme_image_url}" alt="Meme" style="max-width: 100%; border-radius: 12px; border: 1px solid #273244;" />
                    </div>`
                  : ""
              }

              ${
                tldrHtml
                  ? `<div style="background-color: #0b0f17; border-left: 3px solid #3b82f6; border-radius: 8px; padding: 14px 16px; margin: 20px 0;">
                      <div style="font-size: 11px; font-weight: 700; text-transform: uppercase; color: #3b82f6; margin-bottom: 8px;">
                        ⚡ TL;DR in 30 Secondi
                      </div>
                      <ul style="margin: 0; padding-left: 18px;">
                        ${tldrHtml}
                      </ul>
                    </div>`
                  : ""
              }

              ${
                post.critical_analysis
                  ? `<div style="color: #cbd5e1; font-size: 14px; line-height: 1.7; margin: 20px 0; white-space: pre-line;">
                      ${post.critical_analysis}
                    </div>`
                  : ""
              }

              ${
                post.takeaway
                  ? `<div style="background-color: #1a2234; border: 1px solid #273244; border-radius: 8px; padding: 14px 16px; margin: 20px 0;">
                      <strong style="color: #ffffff; font-size: 13px;">💡 Cosa significa per te:</strong>
                      <p style="color: #94a3b8; font-size: 13px; margin: 4px 0 0 0; line-height: 1.5;">${post.takeaway}</p>
                    </div>`
                  : ""
              }

              <div style="text-align: center; margin: 30px 0 20px 0;">
                <a href="${postUrl}" style="background-color: #1c79c4; color: #ffffff; display: inline-block; font-size: 13px; font-weight: 600; text-decoration: none; padding: 12px 24px; border-radius: 8px;">
                  Leggi e Vota il Sondaggio sul Blog →
                </a>
              </div>

              <div style="border-top: 1px solid #273244; padding-top: 18px; margin-top: 24px; text-align: center; font-size: 11px; color: #64748b;">
                Ricevi questa email perché ti sei iscritto su <a href="${baseUrl}" style="color: #94a3b8; text-decoration: underline;">Outlinked</a>.<br />
                Non vuoi più ricevere questi aggiornamenti? 
                <a href="${unsubscribeUrl}" style="color: #ef4444; text-decoration: underline; margin-left: 4px;">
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
    let fromAddress = env.RESEND_FROM_EMAIL || "Outlinked <onboarding@resend.dev>";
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
