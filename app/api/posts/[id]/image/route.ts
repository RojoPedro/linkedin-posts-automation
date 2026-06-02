import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { isAuthenticated } from "@/lib/dashboard-auth";
import { extractImageMetadata } from "@/lib/llm/image-metadata";
import { fetchPollinationsImage } from "@/lib/image/pollinations";
import { composePostImage } from "@/lib/image/compose";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Genera (o rigenera) l'immagine "Datapizza-style" per un post.
 *  1. Gemini text estrae title/subtitle/image_prompt
 *  2. Pollinations.ai genera l'illustration concettuale (gratis, no key)
 *  3. Sharp compone il panel bianco + immagine in 1080x1350
 *  4. Salva base64 in posts.image_b64
 */
export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const { id } = await params;
  const supabase = createServiceClient();

  const { data: post } = await supabase
    .from("posts")
    .select("id, source_text, source_title, status")
    .eq("id", id)
    .maybeSingle();

  if (!post) return NextResponse.json({ error: "not found" }, { status: 404 });
  if (post.status === "published") {
    return NextResponse.json({ error: "post gia' pubblicato" }, { status: 400 });
  }

  try {
    const meta = await extractImageMetadata({
      sourceTitle: post.source_title,
      sourceText: post.source_text,
    });

    const bgImage = await fetchPollinationsImage({
      prompt: meta.image_prompt,
      width: 1080,
      height: 810,
    });

    const composed = await composePostImage({
      title: meta.title,
      subtitle: meta.subtitle,
      bgImage,
    });

    const b64 = composed.toString("base64");

    const { error: updateError } = await supabase
      .from("posts")
      .update({ image_b64: b64 })
      .eq("id", id);

    if (updateError) {
      return NextResponse.json({ error: updateError.message }, { status: 500 });
    }

    return NextResponse.json({
      ok: true,
      title: meta.title,
      subtitle: meta.subtitle,
      image_prompt: meta.image_prompt,
      size_bytes: composed.length,
    });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : String(e) },
      { status: 500 },
    );
  }
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const { id } = await params;
  const supabase = createServiceClient();
  const { error } = await supabase.from("posts").update({ image_b64: null }).eq("id", id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
