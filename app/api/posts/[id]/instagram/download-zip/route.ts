import { NextResponse } from "next/server";
import JSZip from "jszip";
import { createServiceClient } from "@/lib/supabase/server";
import { isAuthenticated } from "@/lib/dashboard-auth";
import { renderInstagramSlideImage } from "@/lib/image/instagram-slide";
import type { InstagramCarousel } from "@/lib/types/database";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * GET /api/posts/[id]/instagram/download-zip
 * Renderizza tutte le slide del carosello e crea un archivio .ZIP
 * contenente slide-01.png, slide-02.png, ..., e caption.txt con gli hashtag.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await isAuthenticated())) {
    return new NextResponse("Unauthorized", { status: 401 });
  }

  const { id } = await params;
  const supabase = createServiceClient();

  const { data: post } = await supabase
    .from("posts")
    .select("id, source_title, instagram_carousel, meme_image_url")
    .eq("id", id)
    .maybeSingle();

  if (!post || !post.instagram_carousel) {
    return new NextResponse("Carosello non trovato", { status: 404 });
  }

  const carousel = post.instagram_carousel as InstagramCarousel;
  const slides = carousel.slides ?? [];

  if (slides.length === 0) {
    return new NextResponse("Nessuna slide presente nel carosello", { status: 400 });
  }

  try {
    const zip = new JSZip();

    // Renderizza tutte le slide in parallelo
    const renderPromises = slides.map(async (s, idx) => {
      const slideToRender = { ...s };
      if (slideToRender.type === "cover" && post.meme_image_url) {
        slideToRender.meme_url = post.meme_image_url;
      }

      const buffer = await renderInstagramSlideImage({
        slide: slideToRender,
        slideIndex: idx,
        totalSlides: slides.length,
        themeType: slideToRender.theme || carousel.theme || "light",
        textureType: slideToRender.texture || carousel.texture || "grid",
      });
      const filename = `slide-${String(idx + 1).padStart(2, "0")}.png`;
      zip.file(filename, buffer);
    });

    await Promise.all(renderPromises);

    // Aggiungi file caption.txt formattato pronto da copiare/incollare
    const hashtagsFormatted = (carousel.hashtags ?? [])
      .map((tag) => (tag.startsWith("#") ? tag : `#${tag}`))
      .join(" ");

    const captionContent = `${carousel.caption || ""}\n\n.\n.\n.\n${hashtagsFormatted}\n\n#outlinked @outlinked`;
    zip.file("caption.txt", captionContent.trim());

    const zipBuffer = await zip.generateAsync({ type: "nodebuffer" });

    const safeTitle = (post.source_title || "carousel")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .slice(0, 30);
    const filename = `outlinked-${safeTitle}-${id.slice(0, 6)}.zip`;

    return new NextResponse(new Uint8Array(zipBuffer), {
      status: 200,
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  } catch (e) {
    console.error("Errore generazione ZIP carosello:", e);
    return new NextResponse(
      `Errore generazione ZIP: ${e instanceof Error ? e.message : String(e)}`,
      { status: 500 },
    );
  }
}
