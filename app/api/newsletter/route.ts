import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { sendConfirmationEmail } from "@/lib/email/resend";
import crypto from "crypto";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const json = await req.json().catch(() => null);
  const email = json?.email?.trim()?.toLowerCase();
  const honeypot = json?.hp_field; // Campo invisibile per bloccare bot

  // 1. Blocco Anti-Spam Bot (se il campo honeypot è compilato, scarta)
  if (honeypot) {
    return NextResponse.json({ ok: true, message: "Iscrizione completata!" });
  }

  // 2. Validazione sintassi email
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ error: "Indirizzo email non valido" }, { status: 400 });
  }

  const supabase = createServiceClient();
  const confirmationToken = crypto.randomUUID();

  // 3. Salvataggio in stato 'pending' (non riceve newsletter finché non conferma)
  const { error } = await supabase
    .from("newsletter_subscribers")
    .upsert(
      {
        email,
        status: "pending",
        active: false,
        confirmation_token: confirmationToken,
        source: "blog_page",
      },
      { onConflict: "email" },
    );

  if (error) {
    console.warn("Newsletter upsert error:", error.message);
  }

  // 4. Invio email di conferma Double Opt-in
  await sendConfirmationEmail(email, confirmationToken);

  return NextResponse.json({
    ok: true,
    message: "Ti abbiamo inviato un'email di conferma. Controlla la tua casella di posta per confermare!",
  });
}
