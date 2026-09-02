import { NextResponse } from "next/server";
import { z } from "zod";
import { isAuthenticated } from "@/lib/dashboard-auth";
import { createServiceClient } from "@/lib/supabase/server";
import { schedulePostWithQStash, cancelQStashMessage } from "@/lib/qstash";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const scheduleSchema = z.object({
  publishAt: z.string().datetime(), // ISO 8601 string
});

/**
 * POST /api/posts/[id]/schedule
 * Programma la pubblicazione del post ad una data e ora specifica tramite QStash.
 */
export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const json = await req.json().catch(() => ({}));
  const parsed = scheduleSchema.safeParse(json);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Data non valida o mancante (formato ISO richiesto)" },
      { status: 400 },
    );
  }

  const targetDate = new Date(parsed.data.publishAt);
  const now = new Date();

  // Minimo 1 minuto nel futuro
  if (targetDate.getTime() <= now.getTime() + 60 * 1000) {
    return NextResponse.json(
      { error: "La data di programmazione deve essere almeno tra 1 minuto nel futuro." },
      { status: 400 },
    );
  }

  const supabase = createServiceClient();
  const { data: post, error } = await supabase
    .from("posts")
    .select("id, status, qstash_message_id")
    .eq("id", id)
    .single();

  if (error || !post) {
    return NextResponse.json({ error: "Post non trovato" }, { status: 404 });
  }

  if (post.status === "published") {
    return NextResponse.json({ error: "Il post è già stato pubblicato" }, { status: 400 });
  }

  // Se c'era già un messaggio QStash per questo post, cancellalo prima di crearne uno nuovo
  if (post.qstash_message_id) {
    await cancelQStashMessage(post.qstash_message_id);
  }

  try {
    const { messageId } = await schedulePostWithQStash({
      postId: id,
      publishAt: targetDate,
    });

    const { error: updateError } = await supabase
      .from("posts")
      .update({
        status: "scheduled",
        scheduled_for: targetDate.toISOString(),
        qstash_message_id: messageId,
      })
      .eq("id", id);

    if (updateError) {
      // rollback QStash se DB fallisce
      await cancelQStashMessage(messageId);
      return NextResponse.json({ error: updateError.message }, { status: 500 });
    }

    return NextResponse.json({
      ok: true,
      scheduled_for: targetDate.toISOString(),
      messageId,
    });
  } catch (err) {
    console.error("Errore programmazione QStash:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Errore durante la programmazione con QStash" },
      { status: 500 },
    );
  }
}

/**
 * DELETE /api/posts/[id]/schedule
 * Annulla la programmazione e riporta il post a "draft".
 */
export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const supabase = createServiceClient();

  const { data: post } = await supabase
    .from("posts")
    .select("id, qstash_message_id")
    .eq("id", id)
    .single();

  if (!post) {
    return NextResponse.json({ error: "Post non trovato" }, { status: 404 });
  }

  if (post.qstash_message_id) {
    await cancelQStashMessage(post.qstash_message_id);
  }

  await supabase
    .from("posts")
    .update({
      status: "draft",
      scheduled_for: null,
      qstash_message_id: null,
    })
    .eq("id", id);

  return NextResponse.json({ ok: true, message: "Programmazione annullata" });
}
