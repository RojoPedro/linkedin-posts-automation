import PDFDocument from "pdfkit";
import {
  renderInstagramSlideImage,
  SLIDE_WIDTH,
  SLIDE_HEIGHT,
} from "@/lib/image/instagram-slide";
import type {
  InstagramCarousel,
  InstagramTheme,
  InstagramTexture,
} from "@/lib/types/database";

export interface GenerateLinkedInCarouselPdfOptions {
  carousel: InstagramCarousel;
  theme?: InstagramTheme;
  texture?: InstagramTexture;
}

/**
 * Genera un file PDF multi-pagina compatto e ad altissima fedeltà,
 * in cui ogni pagina è una slide 1080x1350 renderizzata con il motore Satori.
 * 
 * Questo PDF viene caricato direttamente su LinkedIn come `feedshare-document`,
 * creando il carosello sfogliabile nativo per i membri di LinkedIn.
 */
export async function generateLinkedInCarouselPdf(
  options: GenerateLinkedInCarouselPdfOptions,
): Promise<Buffer> {
  const slides = options.carousel.slides ?? [];
  if (slides.length === 0) {
    throw new Error("Nessuna slide disponibile nel carosello per generare il PDF");
  }

  const defaultTheme = options.theme || options.carousel.theme || "light";
  const defaultTexture = options.texture || options.carousel.texture || "grid";

  // 1. Renderizza tutte le slide in parallelo o in sequenza controllata
  const renderedSlideBuffers: Buffer[] = [];
  for (let idx = 0; idx < slides.length; idx++) {
    const slide = slides[idx];
    const slideBuffer = await renderInstagramSlideImage({
      slide,
      slideIndex: idx,
      totalSlides: slides.length,
      themeType: slide.theme || defaultTheme,
      textureType: slide.texture || defaultTexture,
    });
    renderedSlideBuffers.push(slideBuffer);
  }

  // 2. Assembla le slide in un unico PDF con PDFKit
  return new Promise<Buffer>((resolve, reject) => {
    const doc = new PDFDocument({
      autoFirstPage: false,
      info: {
        Title: options.carousel.slides?.[0]?.title || "Outlinked Analysis",
        Author: "Outlinked",
        Subject: options.carousel.caption || "Carosello Pillole & News",
        Keywords: (options.carousel.hashtags || []).join(", "),
      },
    });

    const chunks: Buffer[] = [];
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", (err) => reject(err));

    for (const slideBuffer of renderedSlideBuffers) {
      doc.addPage({
        size: [SLIDE_WIDTH, SLIDE_HEIGHT],
        margin: 0,
      });

      doc.image(slideBuffer, 0, 0, {
        width: SLIDE_WIDTH,
        height: SLIDE_HEIGHT,
      });
    }

    doc.end();
  });
}
