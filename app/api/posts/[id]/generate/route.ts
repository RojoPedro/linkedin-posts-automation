import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { generateLinkedInPost } from "@/lib/llm/gemini";
import { isAuthenticated } from "@/lib/dashboard-auth";
import { fetchArticleText } from "@/lib/article";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Trigger manuale da dashboard: genera (o rigenera) il draft per UN post.
 * Cambia lo status da 'pending' -> 'draft'.
 */
export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const { id } = await params;
  const supabase = createServiceClient();

  const { data: post, error } = await supabase
    .from("posts")
    .select("id, source_text, source_title, source_url, status")
    .eq("id", id)
    .single();

  if (error || !post) {
    return NextResponse.json({ error: "post not found" }, { status: 404 });
  }
  if (post.status === "published") {
    return NextResponse.json({ error: "post already published" }, { status: 400 });
  }

  try {
    // Scarica il contenuto REALE dell'articolo (il source_text del feed e'
    // spesso solo metadata, es. link HN). Fallback al source_text se fallisce.
    let articleText = post.source_text;
    let enriched = false;
    if (post.source_url) {
      const fetched = await fetchArticleText(post.source_url);
      if (fetched) {
        articleText = fetched;
        enriched = true;
      }
    }

    const generated = await generateLinkedInPost({
      sourceText: articleText,
      sourceTitle: post.source_title,
      sourceUrl: post.source_url,
    });

    // Persisti il testo arricchito cosi' anche la generazione immagine/meme
    // (che legge source_text) usa il contenuto reale, non i metadata del feed.
    const update: {
      generated_post: string;
      status: "draft";
      is_read: boolean;
      source_text?: string;
    } = {
      generated_post: generated,
      status: "draft",
      is_read: false, // nuovo draft = non letto -> badge in nav
    };
    if (enriched) update.source_text = articleText;

    const { error: updateError } = await supabase.from("posts").update(update).eq("id", id);

    if (updateError) {
      return NextResponse.json({ error: updateError.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true, generated_post: generated });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : String(err) },
      { status: 500 },
    );
  }
}
