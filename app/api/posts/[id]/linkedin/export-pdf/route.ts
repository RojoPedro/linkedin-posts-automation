import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { generateLinkedInCarouselPdf } from "@/lib/image/linkedin-carousel-pdf";
import type { InstagramCarousel } from "@/lib/types/database";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * GET /api/posts/[id]/linkedin/export-pdf
 * Restituisce un file PDF multi-pagina (1080x1350pt) ad altissima definizione,
 * perfettamente ottimizzato per essere caricato come carosello documento su LinkedIn.
 */
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const supabase = createServiceClient();

  const { data: post } = await supabase
    .from("posts")
    .select("id, source_title, header_title, instagram_carousel")
    .eq("id", id)
    .maybeSingle();

  if (!post || !post.instagram_carousel) {
    return new NextResponse("Carosello non trovato", { status: 404 });
  }

  const carousel = post.instagram_carousel as unknown as InstagramCarousel;
  if (!carousel.slides || carousel.slides.length === 0) {
    return new NextResponse("Nessuna slide presente", { status: 400 });
  }

  try {
    const pdfBuffer = await generateLinkedInCarouselPdf({
      carousel,
    });

    const safeTitle = (post.header_title || post.source_title || "linkedin-carousel")
      .toLowerCase()
      .replace(/\[\[|\]\]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .slice(0, 40);

    const filename = `${safeTitle}-linkedin-carousel.pdf`;

    return new NextResponse(new Uint8Array(pdfBuffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-cache",
      },
    });
  } catch (e) {
    console.error("Errore esportazione PDF LinkedIn:", e);
    return new NextResponse(
      `Errore generazione PDF: ${e instanceof Error ? e.message : "Sconosciuto"}`,
      { status: 500 },
    );
  }
}
