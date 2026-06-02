import sharp from "sharp";

/**
 * Compone un'immagine LinkedIn 1080x1350 stile "Datapizza":
 *   - top 40% bianco con titolo bold + sottotitolo + logo "out"
 *   - bottom 60% immagine concettuale generata
 *
 * Title format: parole tra [[ ]] vengono colorate (1° highlight rosso, 2° blu).
 */

const WIDTH = 1080;
const HEIGHT = 1350;
const TOP_PANEL_H = 540; // ~40%
const BOTTOM_PANEL_H = HEIGHT - TOP_PANEL_H;

const COLORS = {
  bg: "#ffffff",
  text: "#0f172a",
  subtitle: "#64748b",
  accentRed: "#dc2626",
  accentBlue: "#1c79c4",
  border: "#e2e8f0",
};

// Brand logo: lo stesso "out" del favicon
const LOGO_SVG = `<svg width="56" height="56" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
  <rect width="100" height="100" rx="16" fill="${COLORS.accentBlue}"/>
  <text x="50" y="74" font-family="sans-serif" font-weight="900" font-size="60" text-anchor="middle" fill="white">out</text>
</svg>`;

interface TextSegment {
  text: string;
  color: string;
}

/**
 * Parsa il titolo "Esiste un [[mercato nero]] da [[6 milioni]] su GitHub"
 * in segmenti colorati. 1° highlight -> rosso, 2° -> blu, 3°+ -> rosso ciclico.
 */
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
    const color = highlightIdx % 2 === 0 ? COLORS.accentRed : COLORS.accentBlue;
    segments.push({ text: m[1], color });
    highlightIdx++;
    lastIndex = m.index + m[0].length;
  }
  if (lastIndex < raw.length) {
    segments.push({ text: raw.slice(lastIndex), color: COLORS.text });
  }
  return segments;
}

/**
 * Word-wrap dei segmenti su `maxCharsPerLine`. Mantiene il colore per word.
 * Ritorna array di array di parole-segmento ("token") per linea.
 */
type Token = { text: string; color: string };
function wrapSegments(segments: TextSegment[], maxCharsPerLine: number): Token[][] {
  // Tokenizza per parola, preservando il colore
  const tokens: Token[] = [];
  for (const seg of segments) {
    const words = seg.text.split(/(\s+)/).filter((w) => w.length > 0);
    for (const w of words) tokens.push({ text: w, color: seg.color });
  }

  const lines: Token[][] = [];
  let current: Token[] = [];
  let currentLen = 0;
  for (const tok of tokens) {
    const isSpace = /^\s+$/.test(tok.text);
    if (isSpace) {
      if (current.length === 0) continue; // niente spazi a inizio riga
      current.push(tok);
      currentLen += tok.text.length;
      continue;
    }
    if (currentLen + tok.text.length > maxCharsPerLine && current.length > 0) {
      // trim trailing whitespace
      while (current.length > 0 && /^\s+$/.test(current[current.length - 1].text)) current.pop();
      lines.push(current);
      current = [tok];
      currentLen = tok.text.length;
    } else {
      current.push(tok);
      currentLen += tok.text.length;
    }
  }
  if (current.length > 0) {
    while (current.length > 0 && /^\s+$/.test(current[current.length - 1].text)) current.pop();
    lines.push(current);
  }
  return lines;
}

function escapeXml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function buildTopPanelSvg(args: { title: string; subtitle: string }): Buffer {
  const segments = parseTitle(args.title);

  // Empiricamente: a font-size 64 bold, ~18-20 caratteri stanno comodi su 1080
  const lines = wrapSegments(segments, 22);
  const titleFontSize = lines.length >= 3 ? 56 : 64;
  const titleLineHeight = Math.round(titleFontSize * 1.1);
  const subtitleFontSize = 28;

  // Posizionamento
  const paddingX = 64;
  const logoY = 56;
  const logoSize = 56;

  // Calcolo verticale: titolo + gap + sottotitolo, verticalmente bilanciato sotto il logo
  const titleTotalH = lines.length * titleLineHeight;
  const gap = 24;
  const subtitleH = subtitleFontSize * 1.3;
  const contentH = titleTotalH + gap + subtitleH;
  const contentStartY = Math.max(logoY + logoSize + 40, (TOP_PANEL_H - contentH) / 2);

  // SVG title tspans
  const titleTspans = lines
    .map((line, idx) => {
      const y = contentStartY + (idx + 1) * titleLineHeight - 10;
      const spans = line
        .map(
          (tok) =>
            `<tspan fill="${tok.color}">${escapeXml(tok.text)}</tspan>`,
        )
        .join("");
      return `<text x="${paddingX}" y="${y}" font-family="sans-serif" font-weight="900" font-size="${titleFontSize}" letter-spacing="-1">${spans}</text>`;
    })
    .join("");

  const subtitleY = contentStartY + titleTotalH + gap + subtitleFontSize;

  return Buffer.from(`<svg width="${WIDTH}" height="${TOP_PANEL_H}" xmlns="http://www.w3.org/2000/svg">
  <rect width="${WIDTH}" height="${TOP_PANEL_H}" fill="${COLORS.bg}"/>
  ${LOGO_SVG.replace("<svg", `<svg x="${paddingX}" y="${logoY}"`).replace(`width="56" height="56"`, ``)}
  ${titleTspans}
  <text x="${paddingX}" y="${subtitleY}" font-family="sans-serif" font-weight="500" font-size="${subtitleFontSize}" fill="${COLORS.subtitle}">${escapeXml(args.subtitle)}</text>
  <line x1="0" y1="${TOP_PANEL_H - 1}" x2="${WIDTH}" y2="${TOP_PANEL_H - 1}" stroke="${COLORS.border}" stroke-width="2"/>
</svg>`);
}

/**
 * Compone l'immagine finale 1080x1350.
 * Ritorna PNG buffer.
 */
export async function composePostImage(args: {
  title: string;
  subtitle: string;
  bgImage: Buffer; // immagine concettuale generata (qualsiasi dimensione, sara' resizata)
}): Promise<Buffer> {
  // 1) Resize/crop l'immagine bg a 1080x810
  const bgResized = await sharp(args.bgImage)
    .resize(WIDTH, BOTTOM_PANEL_H, { fit: "cover", position: "center" })
    .toBuffer();

  // 2) Costruisci l'SVG del pannello top
  const topPanelSvg = buildTopPanelSvg({ title: args.title, subtitle: args.subtitle });
  const topPanelPng = await sharp(topPanelSvg).png().toBuffer();

  // 3) Composita su canvas finale
  const composed = await sharp({
    create: {
      width: WIDTH,
      height: HEIGHT,
      channels: 3,
      background: COLORS.bg,
    },
  })
    .composite([
      { input: topPanelPng, top: 0, left: 0 },
      { input: bgResized, top: TOP_PANEL_H, left: 0 },
    ])
    .png({ compressionLevel: 9 })
    .toBuffer();

  return composed;
}
