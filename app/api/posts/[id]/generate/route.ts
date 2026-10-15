import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { generateCompleteBlogPost } from "@/lib/llm/content-engine";
import { captionImgflipMeme, listImgflipTemplates } from "@/lib/image/imgflip";
import { isAuthenticated } from "@/lib/dashboard-auth";
import { fetchArticleText } from "@/lib/article";
import { attachBlogLinkToLinkedInPost } from "@/lib/linkedin";
import { generateInstagramCarousel } from "@/lib/llm/instagram-carousel";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Trigger da dashboard (o pipeline): genera il draft completo per UN post:
 * - Titolo accattivante con parole chiave evidenziate
 * - Meme template matchato e renderizzato via MemeAPI/Imgflip
 * - TL;DR in 30 secondi (3 bullet points)
 * - Analisi Critica approfondita
 * - Takeaway pratico
 * - Sondaggio per la community
 * - Testo pronto per LinkedIn (formato corto con link blog)
 * - Carosello Instagram completo (4-6 slide moderne pronte per IG e LinkedIn PDF)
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
    .select("id, source_text, source_title, source_url, topic, status")
    .eq("id", id)
    .single();

  if (error || !post) {
    return NextResponse.json({ error: "post not found" }, { status: 404 });
  }
  if (post.status === "published") {
    return NextResponse.json({ error: "post already published" }, { status: 400 });
  }

  try {
    // 1. Scarica il contenuto REALE dell'articolo se presente source_url
    let articleText = post.source_text;
    let enriched = false;
    if (post.source_url) {
      const fetched = await fetchArticleText(post.source_url);
      if (fetched) {
        articleText = fetched;
        enriched = true;
      }
    }

    // 2. Fetch templates Imgflip
    const templates = await listImgflipTemplates();

    // 3. Generazione unificata concorrente: Blog Post + Carosello Instagram
    const [blogResult, carousel] = await Promise.all([
      generateCompleteBlogPost({
        sourceTitle: post.source_title,
        sourceUrl: post.source_url,
        sourceText: articleText,
        topic: post.topic,
        availableTemplates: templates,
      }),
      generateInstagramCarousel({
        sourceTitle: post.source_title,
        sourceText: articleText,
        topic: post.topic,
      }).catch((err) => {
        console.warn("Generazione carosello Instagram automatica fallita in generate route:", err);
        return null;
      }),
    ]);

    const { output, pollOptions, sponsoredCard } = blogResult;

    // 4. Render del meme via Imgflip/MemeAPI
    const { url: memeUrl } = await captionImgflipMeme({
      templateId: output.meme.template_id,
      texts: output.meme.box_texts,
    });

    // Collega il meme alla cover slide del carosello
    if (carousel && Array.isArray(carousel.slides) && carousel.slides.length > 0 && memeUrl) {
      carousel.slides[0].meme_url = memeUrl;
    }

    // 5. Aggiornamento completo del post in Supabase
    const updatePayload = {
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
      generated_post: attachBlogLinkToLinkedInPost(output.linkedin_post, id),
      instagram_carousel: carousel,
      status: "draft" as const,
      is_read: false,
      ...(enriched ? { source_text: articleText } : {}),
    };

    const { error: updateError } = await supabase.from("posts").update(updatePayload).eq("id", id);

    if (updateError) {
      return NextResponse.json({ error: updateError.message }, { status: 500 });
    }

    return NextResponse.json({
      ok: true,
      data: {
        id,
        header: output.header,
        meme: { ...output.meme, url: memeUrl },
        tldr: output.tldr,
        critical_analysis: output.critical_analysis,
        takeaway: output.takeaway,
        poll: { question: output.poll.question, options: pollOptions },
        linkedin_post: output.linkedin_post,
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : String(err) },
      { status: 500 },
    );
  }
}
