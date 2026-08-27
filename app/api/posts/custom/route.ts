import { NextResponse } from "next/server";
import { z } from "zod";
import { createServiceClient } from "@/lib/supabase/server";
import { generateCompleteBlogPost } from "@/lib/llm/content-engine";
import { captionImgflipMeme, listImgflipTemplates } from "@/lib/image/imgflip";
import { isAuthenticated } from "@/lib/dashboard-auth";
import { fetchArticleText } from "@/lib/article";
import { attachBlogLinkToLinkedInPost } from "@/lib/linkedin";
import crypto from "crypto";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const createCustomPostSchema = z.object({
  url: z.string().url("Inserisci un URL valido"),
  topic: z.enum(["tech", "finance", "growth"]).default("tech"),
  custom_notes: z.string().optional(),
});

/**
 * Crea un nuovo post/draft on-demand a partire da qualsiasi URL web.
 */
export async function POST(req: Request) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  let body;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = createCustomPostSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Dati non validi" }, { status: 400 });
  }

  const { url, topic, custom_notes } = parsed.data;
  const supabase = createServiceClient();

  try {
    // 1. Scarica il contenuto dell'articolo
    const fetchedText = await fetchArticleText(url);
    const sourceText = fetchedText
      ? (custom_notes ? `[Note editoriali dell'autore: ${custom_notes}]\n\n${fetchedText}` : fetchedText)
      : (custom_notes ? `[Note dell'autore: ${custom_notes}]\nURL Fonte: ${url}` : `Articolo da: ${url}`);

    // 2. Fetch template meme
    const templates = await listImgflipTemplates();

    // 3. Genera pacchetto completo con Gemini Content Engine
    const { output, pollOptions, sponsoredCard } = await generateCompleteBlogPost({
      sourceTitle: `Articolo da ${new URL(url).hostname}`,
      sourceUrl: url,
      sourceText,
      topic,
      availableTemplates: templates,
    });

    // 4. Render del meme
    const { url: memeUrl } = await captionImgflipMeme({
      templateId: output.meme.template_id,
      texts: output.meme.box_texts,
    });

    const postId = crypto.randomUUID();

    // 5. Inserisci la nuova bozza su Supabase
    const { data: newPost, error: insertErr } = await supabase
      .from("posts")
      .insert({
        id: postId,
        source_url: url,
        source_title: output.header.title,
        source_text: sourceText,
        topic,
        status: "draft",
        header_title: output.header.title,
        header_subtitle: output.header.subtitle,
        meme_template_id: output.meme.template_id,
        meme_template_name: output.meme.template_name,
        meme_box_texts: output.meme.box_texts,
        meme_image_url: memeUrl,
        tldr: output.tldr,
        critical_analysis: output.critical_analysis,
        takeaway: output.takeaway,
        poll_question: output.poll.question,
        poll_options: pollOptions,
        sponsored_card: sponsoredCard,
        generated_post: attachBlogLinkToLinkedInPost(output.linkedin_post, postId),
        is_read: false,
      })
      .select("id")
      .single();

    if (insertErr || !newPost) {
      console.error("Errore inserimento bozza custom:", insertErr);
      return NextResponse.json({ error: "Errore durante il salvataggio su Supabase" }, { status: 500 });
    }

    return NextResponse.json({ ok: true, id: newPost.id });
  } catch (err) {
    console.error("Errore generazione post custom da URL:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Errore durante la generazione" },
      { status: 500 }
    );
  }
}
