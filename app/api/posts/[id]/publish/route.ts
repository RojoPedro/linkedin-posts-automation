import { NextResponse } from "next/server";
import { z } from "zod";
import { createServiceClient } from "@/lib/supabase/server";
import { publishLinkedInPost, attachBlogLinkToLinkedInPost } from "@/lib/linkedin";
import { isAuthenticated } from "@/lib/dashboard-auth";
import { composeFinalImage } from "@/lib/image/compose";
import { fetchImgflipBytes } from "@/lib/image/imgflip";
import { getBlogPost } from "@/lib/blog";
import { broadcastDailyNewsletter } from "@/lib/email/dispatcher";
import { publishInstagramCarousel } from "@/lib/instagram/publish";
import type { InstagramCarousel } from "@/lib/types/database";
import sizeOf from "image-size";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const bodySchema = z.object({
  // Permette di pubblicare un testo modificato dalla dashboard senza salvare prima.
  text: z.string().min(1).max(3000).optional(),
  skip_newsletter: z.boolean().optional(),
});

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const { id } = await params;
  const supabase = createServiceClient();

  const json = await req.json().catch(() => ({}));
  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid body" }, { status: 400 });
  }

  const { data: post, error } = await supabase
    .from("posts")
    .select("id, generated_post, status, header_title, header_subtitle, meme_image_url, instagram_carousel")
    .eq("id", id)
    .single();

  if (error || !post) {
    return NextResponse.json({ error: "post not found" }, { status: 404 });
  }
  if (post.status === "published") {
    return NextResponse.json({ error: "post already published" }, { status: 400 });
  }

  const rawText = parsed.data.text ?? post.generated_post;
  if (!rawText) {
    return NextResponse.json({ error: "no text to publish" }, { status: 400 });
  }

  // Assicura che il post LinkedIn termini con il link diretto all'analisi sul blog
  const text = attachBlogLinkToLinkedInPost(rawText, id);

  // Se header + meme entrambi presenti, compose immagine finale e attach.
  // Se manca uno dei due, pubblica solo testo (graceful degradation).
  let imageBytes: Buffer | undefined;
  if (post.header_title && post.header_subtitle && post.meme_image_url) {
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
      return NextResponse.json(
        {
          error: `Compose immagine fallita: ${e instanceof Error ? e.message : e}. Niente pubblicato.`,
        },
        { status: 500 },
      );
    }
  }

  try {
    const { urn } = await publishLinkedInPost(text, imageBytes ? { imageBytes } : undefined);

    const { error: updateError } = await supabase
      .from("posts")
      .update({
        status: "published",
        linkedin_post_id: urn,
        generated_post: text,
        published_at: new Date().toISOString(),
      })
      .eq("id", id);

    if (updateError) {
      return NextResponse.json({ error: updateError.message }, { status: 500 });
    }

    if (!parsed.data.skip_newsletter) {
      try {
        const blogPost = await getBlogPost(id);
        if (blogPost) {
          await broadcastDailyNewsletter(blogPost);
        }
      } catch (e) {
        console.warn("Newsletter broadcast warning:", e);
      }
    }

    // Pubblicazione automatica Carosello su Instagram (se carosello presente)
    let instagramResult = undefined;
    if (post.instagram_carousel) {
      try {
        const igRes = await publishInstagramCarousel({
          postId: id,
          carousel: post.instagram_carousel as InstagramCarousel,
        });
        instagramResult = igRes;
        if (igRes.published && igRes.instagram_post_id) {
          await supabase
            .from("posts")
            .update({ instagram_post_id: igRes.instagram_post_id })
            .eq("id", id);
        }
      } catch (igError) {
        console.warn("Instagram publishing warning:", igError);
      }
    }

    try {
      const { revalidatePath, revalidateTag } = await import("next/cache");
      revalidateTag("published_posts");
      revalidatePath("/blog");
    } catch {
      // noop
    }

    return NextResponse.json({ ok: true, urn, instagram: instagramResult });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : String(err) },
      { status: 500 },
    );
  }
}
