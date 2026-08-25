import { createServiceClient } from "@/lib/supabase/server";
import { sendDailyNewsletterEmail } from "@/lib/email/resend";
import type { BlogPost } from "@/lib/blog";

/**
 * Invia l'edizione della newsletter a tutti gli iscritti attivi e confermati.
 */
export async function broadcastDailyNewsletter(
  post: BlogPost,
): Promise<{ sent: number; errors: number }> {
  const supabase = createServiceClient();

  // Trova tutti gli iscritti confermati (status = 'active')
  const { data: subscribers, error } = await supabase
    .from("newsletter_subscribers")
    .select("email, confirmation_token")
    .eq("status", "active")
    .eq("active", true);

  if (error || !subscribers || subscribers.length === 0) {
    console.log("Nessun iscritto attivo a cui inviare la newsletter.");
    return { sent: 0, errors: 0 };
  }

  let sent = 0;
  let errors = 0;

  for (const sub of subscribers) {
    const token = sub.confirmation_token || "general";
    const res = await sendDailyNewsletterEmail(sub.email, token, post);
    if (res.ok) {
      sent++;
    } else {
      errors++;
      console.warn(`Errore invio newsletter a ${sub.email}:`, res.error);
    }
  }

  return { sent, errors };
}
