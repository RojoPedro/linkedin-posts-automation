import PDFDocument from "pdfkit";
import sizeOf from "image-size";
import type { InstagramCarousel, InstagramSlide, InstagramTheme } from "@/lib/types/database";

const THEME_COLORS: Record<InstagramTheme, {
  bg: string;
  fg: string;
  muted: string;
  cardBg: string;
  cardBorder: string;
  accentBlue: string;
  accentPurple: string;
}> = {
  light: {
    bg: "#ffffff",
    fg: "#0f172a",
    muted: "#64748b",
    cardBg: "#f8fafc",
    cardBorder: "#e2e8f0",
    accentBlue: "#1c79c4",
    accentPurple: "#7c3aed",
  },
  dark: {
    bg: "#0b0f17",
    fg: "#f8fafc",
    muted: "#94a3b8",
    cardBg: "#131926",
    cardBorder: "#1e293b",
    accentBlue: "#38bdf8",
    accentPurple: "#a855f7",
  },
  royal: {
    bg: "#0c1021",
    fg: "#ffffff",
    muted: "#a5b4fc",
    cardBg: "#181f38",
    cardBorder: "#2a375f",
    accentBlue: "#60a5fa",
    accentPurple: "#c084fc",
  },
};

interface FormattedChunk {
  text: string;
  color: string;
  isBold: boolean;
}

function parseFormattedChunks(
  raw: string,
  themeColors: (typeof THEME_COLORS)["light"],
  defaultColor?: string,
): FormattedChunk[] {
  const baseColor = defaultColor || themeColors.fg;
  const chunks: FormattedChunk[] = [];
  const tokenRegex = /(\[\[.+?\]\]|\*\*.+?\*\*|[^\s\[\*]+|\s+)/g;
  let match: RegExpExecArray | null;
  let highlightCount = 0;

  while ((match = tokenRegex.exec(raw)) !== null) {
    const chunk = match[0];
    if (chunk.startsWith("[[") && chunk.endsWith("]]")) {
      const inner = chunk.slice(2, -2);
      const color = highlightCount % 2 === 0 ? themeColors.accentPurple : themeColors.accentBlue;
      highlightCount++;
      chunks.push({ text: inner, color, isBold: true });
    } else if (chunk.startsWith("**") && chunk.endsWith("**")) {
      const inner = chunk.slice(2, -2);
      chunks.push({ text: inner, color: themeColors.fg, isBold: true });
    } else {
      chunks.push({ text: chunk, color: baseColor, isBold: false });
    }
  }

  return chunks;
}

async function fetchImageBuffer(url: string): Promise<Buffer | null> {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const arrayBuffer = await res.arrayBuffer();
    return Buffer.from(arrayBuffer);
  } catch (e) {
    console.error("Errore fetch image buffer per PDF:", e);
    return null;
  }
}

/**
 * Genera un PDF Vettoriale Multipagina (1080x1350 pt per slide)
 * compatibile con il parser di importazione di Canva.
 * Ogni testo, immagine e forma diventa un elemento separato ed editabile in Canva.
 */
export async function generateCanvaVectorPdf(args: {
  carousel: InstagramCarousel;
  memeUrl?: string | null;
}): Promise<Buffer> {
  const { carousel, memeUrl } = args;
  const slides = carousel.slides ?? [];

  return new Promise(async (resolve, reject) => {
    try {
      const doc = new PDFDocument({
        autoFirstPage: false,
        size: [1080, 1350],
        margin: 0,
        info: {
          Title: "Outlinked Instagram Carousel for Canva",
          Author: "Outlinked Automation",
        },
      });

      const buffers: Buffer[] = [];
      doc.on("data", (chunk) => buffers.push(chunk));
      doc.on("end", () => resolve(Buffer.concat(buffers)));
      doc.on("error", (err) => reject(err));

      // Pre-fetch meme se presente
      let memeBuffer: Buffer | null = null;
      if (memeUrl) {
        memeBuffer = await fetchImageBuffer(memeUrl);
      }

      for (let idx = 0; idx < slides.length; idx++) {
        const slide = slides[idx];
        const effectiveTheme = slide.theme || carousel.theme || "light";
        const colors = THEME_COLORS[effectiveTheme] ?? THEME_COLORS.light;

        doc.addPage({ size: [1080, 1350], margin: 0 });

        // 1. Sfondo Solido
        doc.rect(0, 0, 1080, 1350).fill(colors.bg);

        // 2. Texture Vettoriale (se grid o dots)
        const effectiveTexture = slide.texture || carousel.texture || "grid";
        if (effectiveTexture === "grid") {
          doc.lineWidth(1).strokeColor(colors.fg, 0.06);
          for (let x = 44; x < 1080; x += 44) {
            doc.moveTo(x, 0).lineTo(x, 1350).stroke();
          }
          for (let y = 44; y < 1350; y += 44) {
            doc.moveTo(0, y).lineTo(1080, y).stroke();
          }
        }

        // 3. Top Logo "out" (tranne su outro)
        if (slide.type !== "outro") {
          const logoX = (1080 - 58) / 2;
          const logoY = slide.type === "cover" ? 48 : 56;
          doc.roundedRect(logoX, logoY, 58, 58, 14).fill("#1c79c4");
          doc.fillColor("#ffffff").font("Helvetica-Bold").fontSize(30).text("out", logoX, logoY + 12, {
            width: 58,
            align: "center",
          });
        }

        // =================================================================
        // SLIDE 1: COVER
        // =================================================================
        if (slide.type === "cover") {
          const titleY = 126;
          doc.font("Helvetica-Bold").fontSize(56);

          // Renderizza titolo centrato
          const titleChunks = parseFormattedChunks(slide.title || "", colors);
          const fullTitleText = titleChunks.map((c) => c.text).join("");

          // Canva parser riconosce blocchi di testo formattati
          doc.fillColor(colors.fg).text(fullTitleText, 64, titleY, {
            width: 952,
            align: "center",
            lineGap: 6,
          });

          // Inserisci Meme Vettoriale / Immagine al centro
          const slideMemeUrl = slide.meme_url || memeUrl;
          const currentMemeBuffer = slide.meme_url && slide.meme_url !== memeUrl 
            ? await fetchImageBuffer(slide.meme_url) 
            : memeBuffer;

          if (currentMemeBuffer) {
            let renderW = 920;
            let renderH = 860;
            try {
              const dimensions = sizeOf(currentMemeBuffer);
              if (dimensions.width && dimensions.height) {
                const scale = Math.min(920 / dimensions.width, 880 / dimensions.height);
                renderW = Math.round(dimensions.width * scale);
                renderH = Math.round(dimensions.height * scale);
              }
            } catch (e) {
              console.warn("sizeOf error in PDF export:", e);
            }

            const memeBoxY = 280;
            const memeBoxH = 960;
            const posX = (1080 - renderW) / 2;
            const posY = memeBoxY + (memeBoxH - renderH) / 2;

            doc.image(currentMemeBuffer, posX, posY, {
              width: renderW,
              height: renderH,
            });
          } else if (slide.subtitle) {
            // Box fallback se non c'è il meme
            doc.roundedRect(90, 480, 900, 220, 20).fillAndStroke(colors.cardBg, colors.cardBorder);
            doc.fillColor(colors.fg).font("Helvetica").fontSize(32).text(slide.subtitle, 120, 530, {
              width: 840,
              align: "center",
              lineGap: 8,
            });
          }
        }

        // =================================================================
        // SLIDE 2: TEXT / STORY (Optically Centered)
        // =================================================================
        else if (slide.type === "text") {
          const hasWidget = slide.quote || slide.comparison || slide.insight || slide.subtitle;
          const titleY = hasWidget ? 220 : 360;
          doc.fillColor(colors.fg).font("Helvetica-Bold").fontSize(58).text(
            slide.title.replace(/\[\[|\]\]/g, ""),
            72,
            titleY,
            { width: 936, align: "center", lineGap: 6 }
          );

          // Body text
          const bodyY = hasWidget ? 350 : 500;
          if (slide.body) {
            doc.fillColor(colors.fg).font("Helvetica").fontSize(34).text(
              slide.body.replace(/\*\*/g, ""),
              72,
              bodyY,
              { width: 936, align: "left", lineGap: 16 }
            );
          }

          // Bottom visual widgets (Quote, Comparison, Insight or Subtitle)
          const widgetY = 680;
          if (slide.quote) {
            doc.roundedRect(72, widgetY, 936, 260, 20).fillAndStroke(colors.cardBg, colors.cardBorder);
            doc.roundedRect(104, widgetY + 28, 40, 40, 20).fill(colors.accentPurple);
            doc.fillColor("#ffffff").font("Helvetica-Bold").fontSize(18).text("💬", 104, widgetY + 38, { width: 40, align: "center" });
            doc.fillColor(colors.fg).font("Helvetica-Bold").fontSize(26).text(slide.quote.author, 160, widgetY + 28);
            if (slide.quote.handle) {
              doc.fillColor(colors.accentBlue).font("Helvetica").fontSize(20).text(slide.quote.handle, 160, widgetY + 58);
            }
            doc.fillColor(colors.fg).font("Helvetica").fontSize(26).text(
              slide.quote.text.replace(/\*\*/g, ""),
              104,
              widgetY + 95,
              { width: 872, lineGap: 8 }
            );
          } else if (slide.comparison) {
            const halfW = (936 - 20) / 2;
            doc.roundedRect(72, widgetY, halfW, 240, 18).fillAndStroke(colors.cardBg, colors.cardBorder);
            doc.rect(72, widgetY, halfW, 6).fill(colors.muted);
            doc.fillColor(colors.muted).font("Helvetica-Bold").fontSize(20).text(slide.comparison.left_label, 96, widgetY + 28);
            doc.fillColor(colors.fg).font("Helvetica-Bold").fontSize(26).text(slide.comparison.left_value, 96, widgetY + 70, { width: halfW - 48, lineGap: 6 });

            const rightX = 72 + halfW + 20;
            doc.roundedRect(rightX, widgetY, halfW, 240, 18).fillAndStroke(colors.cardBg, colors.cardBorder);
            doc.rect(rightX, widgetY, halfW, 6).fill(colors.accentPurple);
            doc.fillColor(colors.accentPurple).font("Helvetica-Bold").fontSize(20).text(slide.comparison.right_label, rightX + 24, widgetY + 28);
            doc.fillColor(colors.accentBlue).font("Helvetica-Bold").fontSize(26).text(slide.comparison.right_value, rightX + 24, widgetY + 70, { width: halfW - 48, lineGap: 6 });
          } else if (slide.insight) {
            doc.roundedRect(72, widgetY, 936, 200, 18).fillAndStroke(colors.cardBg, colors.cardBorder);
            doc.rect(72, widgetY, 8, 200).fill(colors.accentBlue);
            doc.fillColor(colors.accentBlue).font("Helvetica-Bold").fontSize(20).text(slide.insight.badge || "⚡ IN PAROLE POVERE", 104, widgetY + 24);
            doc.fillColor(colors.fg).font("Helvetica").fontSize(26).text(
              slide.insight.text.replace(/\*\*/g, ""),
              104,
              widgetY + 60,
              { width: 880, lineGap: 8 }
            );
          } else if (slide.subtitle) {
            doc.roundedRect(72, widgetY, 936, 160, 18).fillAndStroke(colors.cardBg, colors.cardBorder);
            doc.rect(72, widgetY, 8, 160).fill(colors.accentBlue);
            doc.fillColor(colors.muted).font("Helvetica").fontSize(26).text(`💡 ${slide.subtitle}`, 104, widgetY + 36, {
              width: 880,
              lineGap: 6,
            });
          }
        }

        // =================================================================
        // SLIDE 3: CHART / METRIC (Optically Centered)
        // =================================================================
        else if (slide.type === "chart") {
          const titleY = 240;
          doc.fillColor(colors.fg).font("Helvetica-Bold").fontSize(56).text(
            slide.title.replace(/\[\[|\]\]/g, ""),
            72,
            titleY,
            { width: 936, align: "center", lineGap: 6 }
          );

          if (slide.chart?.metric_value) {
            // Big metric card
            const metricY = 380;
            doc.roundedRect(72, metricY, 936, 260, 24).fillAndStroke(colors.cardBg, colors.cardBorder);
            doc.fillColor(colors.accentPurple).font("Helvetica-Bold").fontSize(84).text(
              slide.chart.metric_value,
              72,
              metricY + 30,
              { width: 936, align: "center" }
            );
            doc.fillColor(colors.fg).font("Helvetica-Bold").fontSize(28).text(
              slide.chart.metric_label || "",
              72,
              metricY + 135,
              { width: 936, align: "center" }
            );
            if (slide.chart.metric_subtext) {
              doc.fillColor(colors.muted).font("Helvetica").fontSize(22).text(
                slide.chart.metric_subtext,
                72,
                metricY + 180,
                { width: 936, align: "center" }
              );
            }
          }

          if (slide.chart?.items && slide.chart.items.length > 0) {
            const chartY = slide.chart.metric_value ? 660 : 380;
            doc.roundedRect(72, chartY, 936, 320, 24).fillAndStroke(colors.cardBg, colors.cardBorder);
            
            slide.chart.items.forEach((item, itemIdx) => {
              const rowY = chartY + 36 + itemIdx * 80;
              doc.fillColor(colors.fg).font("Helvetica-Bold").fontSize(26).text(item.label, 104, rowY);
              doc.fillColor(item.highlight ? colors.accentPurple : colors.fg).font("Helvetica-Bold").fontSize(26).text(
                item.value,
                800,
                rowY,
                { width: 176, align: "right" }
              );

              // Bar
              const barY = rowY + 36;
              doc.roundedRect(104, barY, 872, 16, 8).fill(colors.bg);
              const fillW = ((item.percentage ?? 60) / 100) * 872;
              doc.roundedRect(104, barY, fillW, 16, 8).fill(item.highlight ? colors.accentPurple : colors.accentBlue);
            });
          }

          if (slide.body) {
            const bodyY = slide.chart?.metric_value ? 680 : 740;
            doc.fillColor(colors.muted).font("Helvetica").fontSize(26).text(
              slide.body.replace(/\*\*/g, ""),
              72,
              bodyY,
              { width: 936, align: "center", lineGap: 8 }
            );
          }
        }

        // =================================================================
        // SLIDE 4: POINT / COMPARISON (Optically Centered)
        // =================================================================
        else if (slide.type === "point") {
          const titleY = 240;
          doc.fillColor(colors.fg).font("Helvetica-Bold").fontSize(56).text(
            slide.title.replace(/\[\[|\]\]/g, ""),
            72,
            titleY,
            { width: 936, align: "center", lineGap: 6 }
          );

          (slide.points ?? []).forEach((pt, pIdx) => {
            const cardY = 380 + pIdx * 270;
            doc.roundedRect(72, cardY, 936, 230, 22).fillAndStroke(colors.cardBg, colors.cardBorder);

            // Number badge
            const badgeColor = pIdx === 0 ? colors.accentPurple : colors.accentBlue;
            doc.roundedRect(104, cardY + 28, 36, 36, 8).fill(badgeColor);
            doc.fillColor("#ffffff").font("Helvetica-Bold").fontSize(18).text(
              String(pIdx + 1),
              104,
              cardY + 36,
              { width: 36, align: "center" }
            );

            // Title
            doc.fillColor(colors.fg).font("Helvetica-Bold").fontSize(30).text(pt.title, 154, cardY + 32);

            // Description
            doc.fillColor(colors.muted).font("Helvetica").fontSize(26).text(
              pt.description.replace(/\*\*/g, ""),
              104,
              cardY + 84,
              { width: 872, lineGap: 8 }
            );
          });
        }

        // =================================================================
        // SLIDE 5: TAKEAWAY (Optically Centered)
        // =================================================================
        else if (slide.type === "takeaway") {
          const titleY = 280;
          doc.fillColor(colors.fg).font("Helvetica-Bold").fontSize(56).text(
            slide.title.replace(/\[\[|\]\]/g, ""),
            72,
            titleY,
            { width: 936, align: "center", lineGap: 6 }
          );

          const cardY = 440;
          doc.roundedRect(72, cardY, 936, 320, 26).fillAndStroke(colors.cardBg, colors.cardBorder);
          doc.rect(72, cardY, 10, 320).fill(colors.accentPurple);

          doc.fillColor(colors.accentPurple).font("Helvetica-Bold").fontSize(22).text("💡 INSIGHT CHIAVE", 112, cardY + 36);

          const takeawayText = slide.takeaway || slide.subtitle || slide.body || "";
          doc.fillColor(colors.fg).font("Helvetica-Bold").fontSize(34).text(
            takeawayText.replace(/\*\*/g, ""),
            112,
            cardY + 80,
            { width: 856, lineGap: 14 }
          );
        }

        // =================================================================
        // SLIDE 6: OUTRO
        // =================================================================
        else if (slide.type === "outro") {
          const heroLogoX = (1080 - 116) / 2;
          doc.roundedRect(heroLogoX, 220, 116, 116, 28).fill("#1c79c4");
          doc.fillColor("#ffffff").font("Helvetica-Bold").fontSize(62).text("out", heroLogoX, 246, {
            width: 116,
            align: "center",
          });

          // Outro Title
          doc.fillColor(colors.fg).font("Helvetica-Bold").fontSize(54).text(
            slide.title.replace(/\[\[|\]\]/g, ""),
            72,
            390,
            { width: 936, align: "center", lineGap: 6 }
          );

          // Subtitle
          doc.fillColor(colors.muted).font("Helvetica").fontSize(28).text(
            slide.subtitle || "Ricevi le migliori analisi ogni mattina.",
            120,
            500,
            { width: 840, align: "center", lineGap: 8 }
          );

          // CTA Box
          const ctaY = 660;
          doc.roundedRect(140, ctaY, 800, 220, 24).fillAndStroke(colors.cardBg, colors.cardBorder);
          doc.fillColor(colors.fg).font("Helvetica-Bold").fontSize(30).text(
            slide.cta?.title || "Iscriviti alla Newsletter",
            140,
            ctaY + 44,
            { width: 800, align: "center" }
          );
          doc.fillColor(colors.muted).font("Helvetica").fontSize(22).text(
            slide.cta?.subtitle || "Gratuita · 2 min di lettura",
            140,
            ctaY + 94,
            { width: 800, align: "center" }
          );
          doc.fillColor(colors.accentBlue).font("Helvetica-Bold").fontSize(24).text(
            slide.cta?.action_text || "📩 Link in bio su @outlinked",
            140,
            ctaY + 144,
            { width: 800, align: "center" }
          );
        }
      }

      doc.end();
    } catch (e) {
      reject(e);
    }
  });
}
