import { createServiceClient } from "@/lib/supabase/server";
import { publishLinkedInPost, attachBlogLinkToLinkedInPost } from "@/lib/linkedin";
import { generateLinkedInCarouselPdf } from "@/lib/image/linkedin-carousel-pdf";
import { composeFinalImage } from "@/lib/image/compose";
import { fetchImgflipBytes } from "@/lib/image/imgflip";
import { getBlogPost } from "@/lib/blog";
import { broadcastDailyNewsletter } from "@/lib/email/dispatcher";
import { publishInstagramCarousel } from "@/lib/instagram/publish";
import { generateInstagramCarousel } from "@/lib/llm/instagram-carousel";
import type { InstagramCarousel } from "@/lib/types/database";
import sizeOf from "image-size";
import { revalidatePath, revalidateTag } from "next/cache";

export interface PublishOptions {
  customText?: string;
  skipNewsletter?: boolean;
}

export interface PublishResult {
  ok: boolean;
  urn?: string;
  instagram?: {
    published: boolean;
    instagram_post_id?: string;
    error?: string;
    skipped?: boolean;
  };
  error?: string;
}

/**
 * Esegue la pipeline unificata di pubblicazione per un post:
 * 1. LinkedIn (Carosello Documento PDF nativo con priorità, o Meme Image come fallback)
 * 2. Blog Outlinked (Articolo pubblico)
 * 3. Newsletter (Resend broadcast)
 * 4. Instagram (@outlinked.it carosello multi-slide con polling status_code Meta)
 */
export async function executeUnifiedPostPublish(
  postId: string,
  options?: PublishOptions,
): Promise<PublishResult> {
  const supabase = createServiceClient();

  const { data: post, error } = await supabase
    .from("posts")
    .select(
      "id, generated_post, status, header_title, header_subtitle, meme_image_url, instagram_carousel, topic, source_title, source_text",
    )
    .eq("id", postId)
    .single();

  if (error || !post) {
    throw new Error(`Post non trovato: ${error?.message || postId}`);
  }
  if (post.status === "published") {
    throw new Error("Il post è già stato pubblicato.");
  }

  const rawText = options?.customText ?? post.generated_post;
  if (!rawText) {
    throw new Error("Nessun testo da pubblicare.");
  }

  // 1. Assicura il link al blog in calce
  const text = attachBlogLinkToLinkedInPost(rawText, postId);

  // 2. Prepara il file per LinkedIn: Priorità assoluta al Carosello PDF
  let documentBytes: Buffer | undefined;
  let imageBytes: Buffer | undefined;

  let rawCarousel = post.instagram_carousel as unknown as InstagramCarousel | null;

  // Se il carosello non esiste o non ha slide, generalo al volo adesso per garantire
  // che sia LinkedIn (PDF nativo) che Instagram ricevano il carosello multi-slide completo!
  if (!rawCarousel || !Array.isArray(rawCarousel.slides) || rawCarousel.slides.length === 0) {
    try {
      const textForCarousel = post.source_text || post.generated_post || post.header_title || "";
      if (textForCarousel) {
        console.log(`[Publishing] Generazione automatica on-the-fly carosello per post ${postId}...`);
        const generated = await generateInstagramCarousel({
          sourceTitle: post.source_title || post.header_title,
          sourceText: textForCarousel,
          topic: post.topic ?? undefined,
        });
        if (generated && Array.isArray(generated.slides) && generated.slides.length > 0) {
          if (post.meme_image_url && generated.slides[0]) {
            generated.slides[0].meme_url = post.meme_image_url;
          }
          rawCarousel = generated;
          await supabase
            .from("posts")
            .update({ instagram_carousel: generated })
            .eq("id", postId);
        }
      }
    } catch (genErr) {
      console.warn("Generazione on-the-fly del carosello fallita:", genErr);
    }
  }

  if (rawCarousel && Array.isArray(rawCarousel.slides) && rawCarousel.slides.length > 0) {
    try {
      const carouselWithMeme: InstagramCarousel = {
        ...rawCarousel,
        slides: rawCarousel.slides.map((s, idx) => {
          if (idx === 0 && s.type === "cover" && !s.meme_url && post.meme_image_url) {
            return { ...s, meme_url: post.meme_image_url };
          }
          return s;
        }),
      };
      documentBytes = await generateLinkedInCarouselPdf({
        carousel: carouselWithMeme,
      });
    } catch (pdfErr) {
      console.warn("Generazione PDF carosello per LinkedIn fallita:", pdfErr);
    }
  }

  // Fallback su meme image solo se non c'è il carosello
  if (!documentBytes && post.header_title && post.header_subtitle && post.meme_image_url) {
    try {
      const memeBytes = await fetchImgflipBytes(post.meme_image_url);
      const dim = sizeOf(memeBytes);
      imageBytes = await composeFinalImage({
        title: post.header_title,
        subtitle: post.header_subtitle,
        memeBytes,
        memeWidth: dim.width ?? 1080,
        memeHeight: dim.height ?? 540,
        memeType: dim.type,
      });
    } catch (e) {
      console.warn("Compose immagine meme fallita:", e);
    }
  }

  // 3. Pubblicazione su LinkedIn
  const documentTitle = post.header_title
    ? post.header_title.replace(/\[\[|\]\]/g, "")
    : "Outlinked - Analisi e Pillole";

  let urn: string | undefined;
  let linkedInError: string | undefined;
  try {
    const liRes = await publishLinkedInPost(text, {
      documentBytes,
      documentTitle,
      imageBytes,
    });
    urn = liRes.urn;
  } catch (liErr) {
    linkedInError = liErr instanceof Error ? liErr.message : String(liErr);
    console.error(`Pubblicazione LinkedIn fallita per post ${postId}:`, linkedInError);
  }

  // 4. Aggiorna stato nel DB Supabase
  const { error: updateError } = await supabase
    .from("posts")
    .update({
      status: "published",
      linkedin_post_id: urn ?? null,
      generated_post: text,
      published_at: new Date().toISOString(),
      scheduled_for: null,
      qstash_message_id: null,
    })
    .eq("id", postId);

  if (updateError) {
    throw new Error(`Errore aggiornamento post DB: ${updateError.message}`);
  }

  // 5. Revalida SUBITO la cache Next.js del blog
  try {
    revalidateTag("published_posts");
    revalidatePath("/blog");
    revalidatePath(`/blog/${postId}`);
  } catch (err) {
    console.warn("Revalidation warning:", err);
  }

  // 6. Invia Newsletter agli iscritti
  if (!options?.skipNewsletter) {
    try {
      const blogPost = await getBlogPost(postId);
      if (blogPost) {
        await broadcastDailyNewsletter(blogPost);
      }
    } catch (e) {
      console.warn("Newsletter broadcast warning:", e);
    }
  }

  // 7. Pubblica Carosello su Instagram
  let instagramResult: PublishResult["instagram"] = undefined;
  if (rawCarousel && Array.isArray(rawCarousel.slides) && rawCarousel.slides.length > 0) {
    try {
      const igRes = await publishInstagramCarousel({
        postId,
        carousel: rawCarousel,
      });
      instagramResult = igRes;
      if (igRes.published && igRes.instagram_post_id) {
        await supabase
          .from("posts")
          .update({ instagram_post_id: igRes.instagram_post_id })
          .eq("id", postId);
      } else if (!igRes.published) {
        console.error(`Pubblicazione Instagram fallita per post ${postId}:`, igRes.error);
      }
    } catch (igError) {
      console.warn("Instagram publishing warning:", igError);
      instagramResult = {
        published: false,
        error: igError instanceof Error ? igError.message : String(igError),
      };
    }
  }

  // 8. Ulteriore revalidazione cache dopo eventuale aggiornamento instagram_post_id
  try {
    revalidateTag("published_posts");
    revalidatePath("/blog");
  } catch {
    // noop
  }

  return {
    ok: true,
    urn,
    instagram: instagramResult,
    ...(linkedInError ? { error: linkedInError } : {}),
  };
}
