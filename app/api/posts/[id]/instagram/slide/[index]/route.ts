import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { renderInstagramSlideImage } from "@/lib/image/instagram-slide";
import type { InstagramCarousel } from "@/lib/types/database";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * GET /api/posts/[id]/instagram/slide/[index]
 * Renderizza e restituisce l'immagine PNG ad alta risoluzione (1080x1350)
 * della slide specificata.
 */
export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string; index: string }> },
) {
  const { id, index } = await params;
  const slideIdx = parseInt(index, 10);

  if (isNaN(slideIdx) || slideIdx < 0) {
    return new NextResponse("Indice slide non valido", { status: 400 });
  }

  const supabase = createServiceClient();
  const { data: post } = await supabase
    .from("posts")
    .select("instagram_carousel, meme_image_url")
    .eq("id", id)
    .maybeSingle();

  if (!post || !post.instagram_carousel) {
    return new NextResponse("Carosello non trovato", { status: 404 });
  }

  const carousel = post.instagram_carousel as InstagramCarousel;
  const slides = carousel.slides ?? [];

  if (slideIdx >= slides.length) {
    return new NextResponse("Indice slide fuori scala", { status: 404 });
  }

  const slide = { ...slides[slideIdx] };
  if (slide.type === "cover" && post.meme_image_url) {
    slide.meme_url = post.meme_image_url;
  }

  // Permetti override temporanei da query param per live tuning (es. preview tema/texture)
  const url = new URL(req.url);
  const themeOverride = url.searchParams.get("theme") as InstagramCarousel["theme"] | null;
  const textureOverride = url.searchParams.get("texture") as InstagramCarousel["texture"] | null;

  const theme = themeOverride || carousel.theme || "light";
  const texture = textureOverride || carousel.texture || "grid";

  try {
    const pngBuffer = await renderInstagramSlideImage({
      slide,
      slideIndex: slideIdx,
      totalSlides: slides.length,
      themeType: theme,
      textureType: texture,
    });

    return new NextResponse(new Uint8Array(pngBuffer), {
      status: 200,
      headers: {
        "Content-Type": "image/png",
        "Cache-Control": "public, max-age=60, s-maxage=60",
      },
    });
  } catch (e) {
    console.error("Errore renderInstagramSlideImage:", e);
    return new NextResponse(
      `Errore rendering slide: ${e instanceof Error ? e.message : String(e)}`,
      { status: 500 },
    );
  }
}
