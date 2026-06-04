import { ImageResponse } from "next/og";
import React from "react";

/**
 * Compone due tipi di immagini stile Outlinked/Datapizza:
 *  1) composeHeaderPanel: solo il pannello bianco con logo + titolo + sottotitolo
 *  2) composeFinalImage: pannello di sopra + meme di sotto, single PNG verticale
 */

const WIDTH = 1080;
const HEADER_PANEL_H = 540;

const COLORS = {
  bg: "#ffffff",
  text: "#0f172a",
  subtitle: "#475569",
  accentPurple: "#7c3aed",
  accentBlue: "#1c79c4",
  border: "#e2e8f0",
};

// Inter Black 900 + Medium 500 da jsDelivr — cache module-scope.
let cachedFontBold: ArrayBuffer | null = null;
let cachedFontMedium: ArrayBuffer | null = null;

async function loadFonts(): Promise<{ bold: ArrayBuffer; medium: ArrayBuffer }> {
  if (cachedFontBold && cachedFontMedium) {
    return { bold: cachedFontBold, medium: cachedFontMedium };
  }
  const fetchFont = async (url: string): Promise<ArrayBuffer> => {
    const res = await fetch(url, { cache: "force-cache" });
    if (!res.ok) throw new Error(`Font fetch failed: ${res.status} ${url}`);
    return res.arrayBuffer();
  };
  const [bold, medium] = await Promise.all([
    fetchFont(
      "https://cdn.jsdelivr.net/npm/@fontsource/inter@5.0.20/files/inter-latin-900-normal.woff",
    ),
    fetchFont(
      "https://cdn.jsdelivr.net/npm/@fontsource/inter@5.0.20/files/inter-latin-500-normal.woff",
    ),
  ]);
  cachedFontBold = bold;
  cachedFontMedium = medium;
  return { bold, medium };
}

interface TextSegment {
  text: string;
  color: string;
}

function parseTitle(raw: string): TextSegment[] {
  const segments: TextSegment[] = [];
  const re = /\[\[(.+?)\]\]/g;
  let lastIndex = 0;
  let highlightIdx = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(raw)) !== null) {
    if (m.index > lastIndex) {
      segments.push({ text: raw.slice(lastIndex, m.index), color: COLORS.text });
    }
    const color = highlightIdx % 2 === 0 ? COLORS.accentPurple : COLORS.accentBlue;
    segments.push({ text: m[1], color });
    highlightIdx++;
    lastIndex = m.index + m[0].length;
  }
  if (lastIndex < raw.length) {
    segments.push({ text: raw.slice(lastIndex), color: COLORS.text });
  }
  return segments;
}

interface Word {
  text: string;
  color: string;
}

/**
 * Spezza i segmenti colorati in PAROLE singole, preservando il colore.
 * In Satori ogni <span> e' un flex-item: se un run colorato e' un unico span,
 * il flexWrap spezza la riga ai bordi del run (= il bug "[[..]] manda a capo").
 * Splittando per parola, flexWrap wrappa naturalmente parola-per-parola.
 */
function titleToWords(segments: TextSegment[]): Word[] {
  const words: Word[] = [];
  for (const seg of segments) {
    for (const w of seg.text.split(/\s+/)) {
      if (w.length > 0) words.push({ text: w, color: seg.color });
    }
  }
  return words;
}

interface HeaderJsxArgs {
  title: string;
  subtitle: string;
  titleFontSize: number;
  height: number;
  showBorder: boolean;
}

function HeaderPanelJsx(args: HeaderJsxArgs): React.ReactElement {
  const words = titleToWords(parseTitle(args.title));
  return (
    <div
      style={{
        width: "100%",
        height: args.height,
        display: "flex",
        flexDirection: "column",
        padding: "40px 64px 32px 64px",
        backgroundColor: COLORS.bg,
        borderBottom: args.showBorder ? `2px solid ${COLORS.border}` : "none",
      }}
    >
      {/* Logo top-center */}
      <div
        style={{
          width: "100%",
          display: "flex",
          justifyContent: "center",
          marginBottom: 28,
        }}
      >
        <div
          style={{
            width: 56,
            height: 56,
            borderRadius: 12,
            backgroundColor: COLORS.accentBlue,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            color: "white",
            fontFamily: "Inter",
            fontWeight: 900,
            fontSize: 30,
            letterSpacing: -1,
          }}
        >
          out
        </div>
      </div>

      {/* Title: parole singole come flex-item -> wrap naturale parola-per-parola.
          La spaziatura tra parole e' un marginRight in em (scala col font). */}
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          fontFamily: "Inter",
          fontWeight: 900,
          fontSize: args.titleFontSize,
          lineHeight: 1.05,
          letterSpacing: -2,
        }}
      >
        {words.map((w, i) => (
          <span key={i} style={{ color: w.color, marginRight: "0.26em" }}>
            {w.text}
          </span>
        ))}
      </div>

      {/* Subtitle */}
      <div
        style={{
          marginTop: 20,
          fontFamily: "Inter",
          fontWeight: 500,
          fontSize: 30,
          color: COLORS.subtitle,
          lineHeight: 1.3,
        }}
      >
        {args.subtitle}
      </div>
    </div>
  );
}

function titleFontSizeFor(title: string): number {
  const len = title.replace(/\[\[|\]\]/g, "").length;
  return len > 80 ? 64 : len > 55 ? 72 : 84;
}

function mimeFromType(type?: string): string {
  switch ((type ?? "").toLowerCase()) {
    case "png":
      return "image/png";
    case "gif":
      return "image/gif";
    case "webp":
      return "image/webp";
    case "jpg":
    case "jpeg":
    default:
      return "image/jpeg";
  }
}

/**
 * Pannello header standalone (1080 x 540). Per la preview nella UI.
 */
export async function composeHeaderPanel(args: {
  title: string;
  subtitle: string;
}): Promise<Buffer> {
  const fonts = await loadFonts();
  const response = new ImageResponse(
    HeaderPanelJsx({
      title: args.title,
      subtitle: args.subtitle,
      titleFontSize: titleFontSizeFor(args.title),
      height: HEADER_PANEL_H,
      showBorder: false,
    }),
    {
      width: WIDTH,
      height: HEADER_PANEL_H,
      fonts: [
        { name: "Inter", data: fonts.bold, style: "normal", weight: 900 },
        { name: "Inter", data: fonts.medium, style: "normal", weight: 500 },
      ],
    },
  );
  return Buffer.from(await response.arrayBuffer());
}

/**
 * Immagine finale: pannello header sopra + meme sotto (single PNG).
 * Il meme viene re-sized a larghezza 1080 mantenendo l'aspect ratio.
 */
export async function composeFinalImage(args: {
  title: string;
  subtitle: string;
  memeBytes: Buffer;
  memeWidth: number;
  memeHeight: number;
  memeType?: string; // "jpg" | "png" | "gif" | ... da image-size
}): Promise<Buffer> {
  const fonts = await loadFonts();
  const aspectRatio = args.memeHeight / args.memeWidth;
  const memeRenderedH = Math.round(WIDTH * aspectRatio);
  const totalH = HEADER_PANEL_H + memeRenderedH;
  // CRITICO: Imgflip serve JPEG. Etichettare il data URI come image/png
  // faceva fallire la decodifica in Satori (meme bianco). Usiamo il MIME giusto.
  const mime = mimeFromType(args.memeType);
  const memeDataUri = `data:${mime};base64,${args.memeBytes.toString("base64")}`;

  const response = new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          backgroundColor: COLORS.bg,
        }}
      >
        {HeaderPanelJsx({
          title: args.title,
          subtitle: args.subtitle,
          titleFontSize: titleFontSizeFor(args.title),
          height: HEADER_PANEL_H,
          showBorder: true,
        })}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={memeDataUri}
          alt=""
          width={WIDTH}
          height={memeRenderedH}
          style={{ objectFit: "cover" }}
        />
      </div>
    ),
    {
      width: WIDTH,
      height: totalH,
      fonts: [
        { name: "Inter", data: fonts.bold, style: "normal", weight: 900 },
        { name: "Inter", data: fonts.medium, style: "normal", weight: 500 },
      ],
    },
  );

  return Buffer.from(await response.arrayBuffer());
}
