import { NextResponse } from "next/server";
import { isAuthorizedCronRequest } from "@/lib/auth";
import { createServiceClient } from "@/lib/supabase/server";
import { fetchRss } from "@/lib/rss";
import { selectBestDailyIdea, type CandidateIdea } from "@/lib/llm/curator";
import { generateCompleteBlogPost } from "@/lib/llm/content-engine";
import { captionImgflipMeme, listImgflipTemplates } from "@/lib/image/imgflip";
import { sendTelegramApprovalNotification } from "@/lib/notifications/telegram";
import { sendWhatsAppApprovalNotification } from "@/lib/notifications/whatsapp";
import { fetchArticleText } from "@/lib/article";
import { attachBlogLinkToLinkedInPost } from "@/lib/linkedin";
import { generateInstagramCarousel } from "@/lib/llm/instagram-carousel";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Pipeline Giornaliera Automatica Outlinked v2:
 * 1. Ingestione feed RSS attivi (Fonti Italiane/Europee)
 * 2. Selezione automatica dell'idea migliore del giorno (AI Curator)
 * 3. Generazione automatica bozza completa (Meme + TL;DR + Analisi Critica + Sondaggio)
 * 4. Notifica Telegram/WhatsApp con 4 tasti (Pubblica, Modifica, Scarta, Ignora)
 */
export async function GET(req: Request) {
  if (!isAuthorizedCronRequest(req)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const supabase = createServiceClient();

  // 0. Housekeeping automatico: pulizia record pending obsoleti
  try {
    await supabase.rpc("cleanup_old_pending_data");
  } catch (e) {
    console.warn("Cleanup old pending data notice:", e);
  }

  // 1. Ingestione RSS
  const { data: sources } = await supabase
    .from("sources")
    .select("*")
    .eq("active", true);

  let newlyIngestedCount = 0;

  for (const source of sources ?? []) {
    try {
      const entries = await fetchRss(source.rss_url);
      const newEntries = takeUntilGuid(entries, source.last_entry_guid);

      if (newEntries.length === 0) continue;

      const toInsert = newEntries
        .slice()
        .reverse()
        .map((e) => ({
          source_id: source.id,
          source_text: e.contentText,
          source_title: e.title,
          source_url: e.link,
          source_pub_date: e.pubDate ? e.pubDate.toISOString() : null,
          topic: source.category,
          status: "pending" as const,
        }));

      const { error: insertErr } = await supabase.from("posts").insert(toInsert);
      if (!insertErr) {
        newlyIngestedCount += toInsert.length;
        await supabase
          .from("sources")
          .update({
            last_fetched_at: new Date().toISOString(),
            last_entry_guid: entries[0]?.guid ?? source.last_entry_guid,
          })
          .eq("id", source.id);
      }
    } catch (err) {
      console.warn(`Errore fetch source ${source.name}:`, err);
    }
  }

  // 2. Recupera i candidati 'pending' più recenti
  const { data: candidates, error: candErr } = await supabase
    .from("posts")
    .select("id, source_title, source_text, topic, source_url")
    .eq("status", "pending")
    .order("created_at", { ascending: false })
    .limit(25);

  if (candErr || !candidates || candidates.length === 0) {
    return NextResponse.json({
      ok: true,
      message: "Nessun candidato pending disponibile per la selezione.",
      ingested: newlyIngestedCount,
    });
  }

  // 3. AI Curator: Selezione automatica dell'idea del giorno
  const selection = await selectBestDailyIdea(candidates as CandidateIdea[]);
  if (!selection) {
    return NextResponse.json({
      ok: true,
      message: "Nessuna idea selezionata dal Curator.",
      ingested: newlyIngestedCount,
    });
  }

  const selectedPost = candidates.find((c) => c.id === selection.selected_id)!;

  // 4. Arricchimento testo da URL originale se presente
  let articleText = selectedPost.source_text;
  if (selectedPost.source_url) {
    const fetched = await fetchArticleText(selectedPost.source_url);
    if (fetched) articleText = fetched;
  }

  // 5. Generazione bozza completa (Content Engine + MemeAPI + Carosello Instagram)
  const templates = await listImgflipTemplates();
  const [{ output, pollOptions, sponsoredCard }, carousel] = await Promise.all([
    generateCompleteBlogPost({
      sourceTitle: selectedPost.source_title,
      sourceUrl: selectedPost.source_url,
      sourceText: articleText,
      topic: selection.topic || selectedPost.topic,
      availableTemplates: templates,
    }),
    generateInstagramCarousel({
      sourceTitle: selectedPost.source_title,
      sourceText: articleText,
      topic: selection.topic || selectedPost.topic,
    }).catch((err) => {
      console.warn("Generazione carosello Instagram automatica fallita in daily-pipeline:", err);
      return null;
    }),
  ]);

  const { url: memeUrl } = await captionImgflipMeme({
    templateId: output.meme.template_id,
    texts: output.meme.box_texts,
  });

  // Collega il meme alla cover slide del carosello
  if (carousel && Array.isArray(carousel.slides) && carousel.slides.length > 0 && memeUrl) {
    carousel.slides[0].meme_url = memeUrl;
  }

  // 6. Salvataggio bozza in Supabase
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
    generated_post: attachBlogLinkToLinkedInPost(output.linkedin_post, selectedPost.id),
    topic: selection.topic || selectedPost.topic,
    source_text: articleText,
    instagram_carousel: carousel,
    status: "draft" as const,
    is_read: false,
  };

  await supabase.from("posts").update(updatePayload).eq("id", selectedPost.id);

  // 7. Invio notifica WhatsApp / Telegram con 4 opzioni di azione rapida
  const notifPayload = {
    postId: selectedPost.id,
    title: output.header.title.replace(/\[\[(.+?)\]\]/g, "$1"),
    topic: selection.topic || selectedPost.topic,
    memeTemplateName: output.meme.template_name,
    tldrFirstPoint: output.tldr[0],
  };

  const [telegramRes, whatsappRes] = await Promise.allSettled([
    sendTelegramApprovalNotification(notifPayload),
    sendWhatsAppApprovalNotification(notifPayload),
  ]);

  return NextResponse.json({
    ok: true,
    curator_selection: selection,
    generated_post_id: selectedPost.id,
    notifications: {
      telegram: telegramRes.status === "fulfilled" ? telegramRes.value : null,
      whatsapp: whatsappRes.status === "fulfilled" ? whatsappRes.value : null,
    },
  });
}

function takeUntilGuid<T extends { guid: string }>(entries: T[], stopGuid: string | null): T[] {
  if (!stopGuid) return entries;
  const idx = entries.findIndex((e) => e.guid === stopGuid);
  return idx === -1 ? entries : entries.slice(0, idx);
}
