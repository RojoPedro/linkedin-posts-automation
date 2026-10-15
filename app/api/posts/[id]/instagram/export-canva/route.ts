import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { generateCanvaVectorPdf } from "@/lib/image/canva-pdf-export";
import type { InstagramCarousel } from "@/lib/types/database";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * GET /api/posts/[id]/instagram/export-canva
 * Restituisce un file PDF Vettoriale multipagina (1080x1350pt)
 * pronto da importare su Canva (drag & drop su canva.com)
 * con testi modificabili e immagini trascinabili.
 */
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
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
  if (!carousel.slides || carousel.slides.length === 0) {
    return new NextResponse("Nessuna slide presente", { status: 400 });
  }

  try {
    const pdfBuffer = await generateCanvaVectorPdf({
      carousel,
      memeUrl: post.meme_image_url,
    });

    const safeTitle = (post.source_title || "instagram-carousel")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .slice(0, 40);

    const filename = `${safeTitle}-canva-editable.pdf`;

    return new NextResponse(new Uint8Array(pdfBuffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-cache",
      },
    });
  } catch (e) {
    console.error("Errore esportazione PDF Canva:", e);
    return new NextResponse(
      `Errore generazione file per Canva: ${e instanceof Error ? e.message : String(e)}`,
      { status: 500 },
    );
  }
}
