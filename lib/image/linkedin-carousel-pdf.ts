import { PDFDocument } from "pdf-lib";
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
 * Utilizza pdf-lib (pure JavaScript, zero filesystem/font dependencies),
 * garantendo piena compatibilità con Vercel Serverless Functions.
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

  // 2. Assembla le slide in un unico PDF con pdf-lib
  const pdfDoc = await PDFDocument.create();
  pdfDoc.setTitle(options.carousel.slides?.[0]?.title || "Outlinked Analysis");
  pdfDoc.setAuthor("Outlinked");
  pdfDoc.setSubject(options.carousel.caption || "Carosello Pillole & News");
  if (options.carousel.hashtags?.length) {
    pdfDoc.setKeywords(options.carousel.hashtags);
  }

  for (const slideBuffer of renderedSlideBuffers) {
    const pngImage = await pdfDoc.embedPng(slideBuffer);
    const page = pdfDoc.addPage([SLIDE_WIDTH, SLIDE_HEIGHT]);
    page.drawImage(pngImage, {
      x: 0,
      y: 0,
      width: SLIDE_WIDTH,
      height: SLIDE_HEIGHT,
    });
  }

  const pdfBytes = await pdfDoc.save();
  return Buffer.from(pdfBytes);
}
