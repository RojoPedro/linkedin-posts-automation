import { NextResponse } from "next/server";
import { executeUnifiedPostPublish } from "@/lib/publishing";
import { getQStashReceiver } from "@/lib/qstash";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * POST /api/posts/[id]/publish-scheduled
 * Endpoint chiamato da Upstash QStash all'orario prefissato.
 * Verifica la firma di QStash oppure il secret Bearer.
 */
export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const rawBody = await req.text();

  // Verifica sicurezza:
  // 1. Tramite Bearer token con CRON_SECRET
  const authHeader = req.headers.get("authorization");
  const cronSecret = process.env.CRON_SECRET;
  const isBearerValid = cronSecret && authHeader === `Bearer ${cronSecret}`;

  // 2. Tramite firma crittografica QStash
  let isSignatureValid = false;
  const receiver = getQStashReceiver();
  if (receiver) {
    const signature = req.headers.get("upstash-signature");
    if (signature) {
      try {
        isSignatureValid = await receiver.verify({
          signature,
          body: rawBody,
        });
      } catch (err) {
        console.warn("Verifica firma QStash fallita:", err);
      }
    }
  }

  if (!isBearerValid && !isSignatureValid) {
    return NextResponse.json(
      { error: "Unauthorized: firma QStash o Bearer token non valido" },
      { status: 401 },
    );
  }

  try {
    const result = await executeUnifiedPostPublish(id);
    return NextResponse.json({ ok: true, scheduled: true, result });
  } catch (err) {
    console.error(`Errore pubblicazione programmata post ${id}:`, err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : String(err) },
      { status: 500 },
    );
  }
}
