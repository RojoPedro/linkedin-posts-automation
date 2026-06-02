import { ImageResponse } from "next/og";
import React from "react";

/**
 * Compone immagine 1080x1350 stile "Datapizza" con @vercel/og (Satori).
 *
 * Perche' Satori invece di Sharp+SVG:
 * - librsvg (Sharp SVG renderer) sul runtime Vercel non trova font di sistema
 *   ed emette tofu (quadrati □). Satori usa font passati esplicitamente.
 * - Layout flexbox supportato nativamente, multi-line wrap automatico.
 * - Output PNG direttamente, niente compositing a posteriori.
 */

const WIDTH = 1080;
const HEIGHT = 1350;
const TOP_PANEL_H = 540;
const BOTTOM_PANEL_H = HEIGHT - TOP_PANEL_H;

const COLORS = {
  bg: "#ffffff",
  text: "#0f172a",
  subtitle: "#475569",
  // 1° highlight viola (al posto del rosso Datapizza, per non sembrare copiato)
  accentPurple: "#7c3aed",
  // 2° highlight: blu LinkedIn-ish, matchato col logo "out"
  accentBlue: "#1c79c4",
  border: "#e2e8f0",
};

// Inter Black: bundled font scaricato lazy dalla CDN rsms.me, cached in module scope.
let cachedFontBold: ArrayBuffer | null = null;
let cachedFontMedium: ArrayBuffer | null = null;

async function loadFonts(): Promise<{ bold: ArrayBuffer; medium: ArrayBuffer }> {
  if (cachedFontBold && cachedFontMedium) {
    return { bold: cachedFontBold, medium: cachedFontMedium };
  }
  // Inter via jsDelivr (npm:@fontsource/inter). WOFF supportato da Satori.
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

export async function composePostImage(args: {
  title: string;
  subtitle: string;
  bgImage: Buffer;
}): Promise<Buffer> {
  const fonts = await loadFonts();
  const segments = parseTitle(args.title);
  const bgDataUri = `data:image/jpeg;base64,${args.bgImage.toString("base64")}`;

  // Font size scalato in base alla lunghezza del titolo (Datapizza style = grosso)
  const titleLen = args.title.replace(/\[\[|\]\]/g, "").length;
  const titleFontSize = titleLen > 80 ? 64 : titleLen > 55 ? 72 : 84;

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
        {/* Top panel: bianco con logo centrato + titolo + sottotitolo */}
        <div
          style={{
            width: "100%",
            height: TOP_PANEL_H,
            display: "flex",
            flexDirection: "column",
            padding: "40px 64px 32px 64px",
            borderBottom: `2px solid ${COLORS.border}`,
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

          {/* Title con colored spans */}
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              fontFamily: "Inter",
              fontWeight: 900,
              fontSize: titleFontSize,
              lineHeight: 1.05,
              letterSpacing: -2,
            }}
          >
            {segments.map((seg, i) => (
              <span key={i} style={{ color: seg.color, whiteSpace: "pre-wrap" }}>
                {seg.text}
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

        {/* Bottom panel: AI-generated illustration */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={bgDataUri}
          alt=""
          width={WIDTH}
          height={BOTTOM_PANEL_H}
          style={{ objectFit: "cover" }}
        />
      </div>
    ),
    {
      width: WIDTH,
      height: HEIGHT,
      fonts: [
        { name: "Inter", data: fonts.bold, style: "normal", weight: 900 },
        { name: "Inter", data: fonts.medium, style: "normal", weight: 500 },
      ],
    },
  );

  const arrayBuffer = await response.arrayBuffer();
  return Buffer.from(arrayBuffer);
}
