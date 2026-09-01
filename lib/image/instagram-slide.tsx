import { ImageResponse } from "next/og";
import React from "react";
import sizeOf from "image-size";
import type {
  InstagramSlide,
  InstagramTheme,
  InstagramTexture,
} from "@/lib/types/database";

export const SLIDE_WIDTH = 1080;
export const SLIDE_HEIGHT = 1350;

// Font cache module-scope
let cachedFontBold: ArrayBuffer | null = null;
let cachedFontMedium: ArrayBuffer | null = null;
let cachedFontRegular: ArrayBuffer | null = null;

async function loadFonts(): Promise<{
  bold: ArrayBuffer;
  medium: ArrayBuffer;
  regular: ArrayBuffer;
}> {
  if (cachedFontBold && cachedFontMedium && cachedFontRegular) {
    return {
      bold: cachedFontBold,
      medium: cachedFontMedium,
      regular: cachedFontRegular,
    };
  }

  const fetchFont = async (url: string): Promise<ArrayBuffer> => {
    const res = await fetch(url, { cache: "force-cache" });
    if (!res.ok) throw new Error(`Font fetch failed: ${res.status} ${url}`);
    return res.arrayBuffer();
  };

  const [bold, medium, regular] = await Promise.all([
    fetchFont(
      "https://cdn.jsdelivr.net/npm/@fontsource/inter@5.0.20/files/inter-latin-900-normal.woff",
    ),
    fetchFont(
      "https://cdn.jsdelivr.net/npm/@fontsource/inter@5.0.20/files/inter-latin-600-normal.woff",
    ),
    fetchFont(
      "https://cdn.jsdelivr.net/npm/@fontsource/inter@5.0.20/files/inter-latin-400-normal.woff",
    ),
  ]);

  cachedFontBold = bold;
  cachedFontMedium = medium;
  cachedFontRegular = regular;
  return { bold, medium, regular };
}

interface ThemeConfig {
  bg: string;
  fg: string;
  muted: string;
  cardBg: string;
  cardBorder: string;
  accentBlue: string;
  accentPurple: string;
  textureStroke: string;
  textureOpacity: number;
}

const THEMES: Record<InstagramTheme, ThemeConfig> = {
  light: {
    bg: "#ffffff",
    fg: "#0f172a",
    muted: "#64748b",
    cardBg: "#f8fafc",
    cardBorder: "#e2e8f0",
    accentBlue: "#1c79c4",
    accentPurple: "#7c3aed",
    textureStroke: "#0f172a",
    textureOpacity: 0.08,
  },
  dark: {
    bg: "#0b0f17",
    fg: "#f8fafc",
    muted: "#94a3b8",
    cardBg: "#131926",
    cardBorder: "#1e293b",
    accentBlue: "#38bdf8",
    accentPurple: "#a855f7",
    textureStroke: "#ffffff",
    textureOpacity: 0.07,
  },
  royal: {
    bg: "#0c1021",
    fg: "#ffffff",
    muted: "#a5b4fc",
    cardBg: "#181f38",
    cardBorder: "#2a375f",
    accentBlue: "#60a5fa",
    accentPurple: "#c084fc",
    textureStroke: "#ffffff",
    textureOpacity: 0.09,
  },
};

interface FormattedWord {
  text: string;
  color: string;
  isBold: boolean;
}

/**
 * Parsa testo con [[keyword]] e **grassetto**, spezzando in parole singole
 * per il wrapping flex corretto in Satori.
 */
function parseFormattedText(
  raw: string,
  theme: ThemeConfig,
  defaultColor?: string,
): FormattedWord[] {
  const baseColor = defaultColor || theme.fg;
  const words: FormattedWord[] = [];

  const tokenRegex = /(\[\[.+?\]\]|\*\*.+?\*\*|[^\s\[\*]+|\s+)/g;
  let match: RegExpExecArray | null;
  let highlightCount = 0;

  while ((match = tokenRegex.exec(raw)) !== null) {
    const chunk = match[0];
    if (/^\s+$/.test(chunk)) continue;

    if (chunk.startsWith("[[") && chunk.endsWith("]]")) {
      const inner = chunk.slice(2, -2);
      const color = highlightCount % 2 === 0 ? theme.accentPurple : theme.accentBlue;
      highlightCount++;
      for (const w of inner.split(/\s+/)) {
        if (w) words.push({ text: w, color, isBold: true });
      }
    } else if (chunk.startsWith("**") && chunk.endsWith("**")) {
      const inner = chunk.slice(2, -2);
      for (const w of inner.split(/\s+/)) {
        if (w) words.push({ text: w, color: theme.fg, isBold: true });
      }
    } else {
      words.push({ text: chunk, color: baseColor, isBold: false });
    }
  }

  return words;
}

function TextureOverlay({
  texture,
  theme,
}: {
  texture: InstagramTexture;
  theme: ThemeConfig;
}) {
  if (texture === "clean") return null;

  if (texture === "grid") {
    return (
      <svg
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          width: SLIDE_WIDTH,
          height: SLIDE_HEIGHT,
        }}
      >
        <defs>
          <pattern
            id="grid-pattern"
            width="44"
            height="44"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M 44 0 L 0 0 0 44"
              fill="none"
              stroke={theme.textureStroke}
              strokeWidth="1.2"
              strokeOpacity={theme.textureOpacity}
            />
          </pattern>
        </defs>
        <rect width={SLIDE_WIDTH} height={SLIDE_HEIGHT} fill="url(#grid-pattern)" />
      </svg>
    );
  }

  if (texture === "dots") {
    return (
      <svg
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          width: SLIDE_WIDTH,
          height: SLIDE_HEIGHT,
        }}
      >
        <defs>
          <pattern
            id="dots-pattern"
            width="36"
            height="36"
            patternUnits="userSpaceOnUse"
          >
            <circle
              cx="18"
              cy="18"
              r="2.2"
              fill={theme.textureStroke}
              fillOpacity={theme.textureOpacity * 1.3}
            />
          </pattern>
        </defs>
        <rect width={SLIDE_WIDTH} height={SLIDE_HEIGHT} fill="url(#dots-pattern)" />
      </svg>
    );
  }

  if (texture === "editorial-lines") {
    return (
      <svg
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          width: SLIDE_WIDTH,
          height: SLIDE_HEIGHT,
        }}
      >
        <defs>
          <pattern
            id="lines-pattern"
            width={SLIDE_WIDTH}
            height="48"
            patternUnits="userSpaceOnUse"
          >
            <line
              x1="0"
              y1="48"
              x2={SLIDE_WIDTH}
              y2="48"
              stroke={theme.textureStroke}
              strokeWidth="1.2"
              strokeOpacity={theme.textureOpacity}
            />
          </pattern>
        </defs>
        <rect width={SLIDE_WIDTH} height={SLIDE_HEIGHT} fill="url(#lines-pattern)" />
      </svg>
    );
  }

  if (texture === "aurora-mesh") {
    return (
      <div
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          width: SLIDE_WIDTH,
          height: SLIDE_HEIGHT,
          display: "flex",
        }}
      >
        <div
          style={{
            position: "absolute",
            top: -100,
            left: -100,
            width: 650,
            height: 650,
            borderRadius: 9999,
            background: "radial-gradient(circle, rgba(124, 58, 237, 0.28) 0%, transparent 70%)",
          }}
        />
        <div
          style={{
            position: "absolute",
            bottom: -100,
            right: -100,
            width: 700,
            height: 700,
            borderRadius: 9999,
            background: "radial-gradient(circle, rgba(28, 121, 196, 0.3) 0%, transparent 70%)",
          }}
        />
      </div>
    );
  }

  return null;
}

export function SlideJsx({
  slide,
  slideIndex,
  totalSlides,
  themeType,
  textureType,
  memeInfo,
}: {
  slide: InstagramSlide;
  slideIndex: number;
  totalSlides: number;
  themeType: InstagramTheme;
  textureType: InstagramTexture;
  memeInfo?: { dataUri?: string; width: number; height: number };
}): React.ReactElement {
  const effectiveThemeType = slide.theme ?? themeType;
  const effectiveTextureType = slide.texture ?? textureType;
  const theme = THEMES[effectiveThemeType] ?? THEMES.light;

  const titleWords = parseFormattedText(slide.title || "", theme);
  const isOutro = slide.type === "outro";
  const isCover = slide.type === "cover";

  return (
    <div
      style={{
        position: "relative",
        width: SLIDE_WIDTH,
        height: SLIDE_HEIGHT,
        display: "flex",
        flexDirection: "column",
        backgroundColor: theme.bg,
        padding: isCover ? "48px 60px 48px 60px" : "54px 72px 42px 72px",
        fontFamily: "Inter",
        overflow: "hidden",
      }}
    >
      <TextureOverlay texture={effectiveTextureType} theme={theme} />

      {/* TOP BAR: Clean centered logo on all slides except outro */}
      {!isOutro && (
        <div
          style={{
            width: "100%",
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            marginBottom: isCover ? 20 : 36,
          }}
        >
          <div
            style={{
              width: 58,
              height: 58,
              borderRadius: 14,
              backgroundColor: "#1c79c4",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "white",
              fontWeight: 900,
              fontSize: 32,
              letterSpacing: -1,
              boxShadow: "0 6px 16px rgba(28, 121, 196, 0.3)",
            }}
          >
            out
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* 1. COVER SLIDE (Title + Meme of the Day, perfectly balanced) */}
      {/* ================================================================= */}
      {slide.type === "cover" && (
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            textAlign: "center",
            flex: 1,
            justifyContent: "space-between",
          }}
        >
          {/* Centered Main Title */}
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              justifyContent: "center",
              textAlign: "center",
              width: "100%",
              fontSize: titleWords.length > 10 ? 58 : 68,
              fontWeight: 900,
              lineHeight: 1.14,
              letterSpacing: -2,
              marginBottom: 16,
            }}
          >
            {titleWords.map((w, i) => (
              <span
                key={i}
                style={{
                  color: w.color,
                  marginRight: "0.26em",
                  fontWeight: 900,
                }}
              >
                {w.text}
              </span>
            ))}
          </div>

          {/* Meme Container with natural aspect ratio without stretching */}
          {slide.meme_url ? (
            <div
              style={{
                display: "flex",
                justifyContent: "center",
                alignItems: "center",
                flex: 1,
                width: "100%",
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={memeInfo?.dataUri || slide.meme_url}
                alt="Meme del giorno"
                width={memeInfo?.width || 900}
                height={memeInfo?.height || 750}
                style={{
                  width: memeInfo?.width || 900,
                  height: memeInfo?.height || 750,
                  borderRadius: 22,
                  border: `2px solid ${theme.cardBorder}`,
                  boxShadow: "0 18px 45px rgba(0,0,0,0.12)",
                }}
              />
            </div>
          ) : (
            /* Fallback context box if no meme */
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                flex: 1,
                width: "100%",
              }}
            >
              {slide.subtitle && (
                <div
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    justifyContent: "center",
                    backgroundColor: theme.cardBg,
                    border: `2px solid ${theme.cardBorder}`,
                    borderRadius: 24,
                    padding: "36px 40px",
                    fontSize: 32,
                    lineHeight: 1.5,
                    color: theme.fg,
                    textAlign: "center",
                    maxWidth: 880,
                  }}
                >
                  {parseFormattedText(slide.subtitle, theme).map((w, i) => (
                    <span
                      key={i}
                      style={{
                        color: w.color,
                        fontWeight: w.isBold ? 700 : 400,
                        marginRight: "0.26em",
                      }}
                    >
                      {w.text}
                    </span>
                  ))}
                </div>
              )}

              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  marginTop: 48,
                  gap: 14,
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    width: 48,
                    height: 48,
                    borderRadius: 9999,
                    backgroundColor: theme.accentBlue,
                    color: "white",
                    fontSize: 22,
                    fontWeight: 900,
                  }}
                >
                  ➔
                </div>
                <span style={{ fontSize: 26, fontWeight: 600, color: theme.fg }}>
                  Scorri per leggere l'analisi
                </span>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ================================================================= */}
      {/* 2. TEXT / STORY SLIDE (Top Title + Body + Bottom Highlight) */}
      {/* ================================================================= */}
      {slide.type === "text" && (
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            flex: 1,
            paddingTop: 16,
          }}
        >
          {/* Centered Title positioned towards top */}
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              justifyContent: "center",
              textAlign: "center",
              width: "100%",
              fontSize: 60,
              fontWeight: 900,
              lineHeight: 1.15,
              letterSpacing: -2,
              marginBottom: 44,
            }}
          >
            {titleWords.map((w, i) => (
              <span
                key={i}
                style={{
                  color: w.color,
                  marginRight: "0.24em",
                  fontWeight: 900,
                }}
              >
                {w.text}
              </span>
            ))}
          </div>

          {/* Narrative Body Text */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              flex: 1,
            }}
          >
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                fontSize: 34,
                lineHeight: 1.62,
                color: theme.fg,
                marginBottom: 40,
              }}
            >
              {parseFormattedText(slide.body || slide.subtitle || "", theme).map(
                (w, i) => (
                  <span
                    key={i}
                    style={{
                      color: w.color,
                      fontWeight: w.isBold ? 700 : 400,
                      marginRight: "0.26em",
                    }}
                  >
                    {w.text}
                  </span>
                ),
              )}
            </div>

            {/* 1. Quote / Tweet Card */}
            {slide.quote && (
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  backgroundColor: theme.cardBg,
                  border: `2px solid ${theme.cardBorder}`,
                  borderRadius: 24,
                  padding: "30px 34px",
                  marginTop: "auto",
                  marginBottom: 16,
                  boxShadow: "0 10px 30px rgba(0,0,0,0.04)",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 14, marginBottom: 14 }}>
                  <div
                    style={{
                      width: 44,
                      height: 44,
                      borderRadius: 9999,
                      backgroundColor: theme.accentPurple,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      color: "white",
                      fontWeight: 900,
                      fontSize: 20,
                    }}
                  >
                    💬
                  </div>
                  <div style={{ display: "flex", flexDirection: "column" }}>
                    <span style={{ fontSize: 24, fontWeight: 800, color: theme.fg }}>
                      {slide.quote.author}
                    </span>
                    {slide.quote.handle && (
                      <span style={{ fontSize: 20, color: theme.accentBlue, fontWeight: 600 }}>
                        {slide.quote.handle}
                      </span>
                    )}
                  </div>
                </div>
                <div style={{ display: "flex", flexWrap: "wrap", fontSize: 28, lineHeight: 1.48, color: theme.fg }}>
                  {parseFormattedText(slide.quote.text, theme).map((w, i) => (
                    <span key={i} style={{ color: w.color, fontWeight: w.isBold ? 700 : 400, marginRight: "0.24em" }}>
                      {w.text}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* 2. Dual Comparison Widget */}
            {slide.comparison && (
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: 12,
                  marginTop: "auto",
                  marginBottom: 16,
                }}
              >
                {slide.comparison.tag && (
                  <div
                    style={{
                      fontSize: 18,
                      fontWeight: 800,
                      color: theme.accentPurple,
                      textTransform: "uppercase",
                      letterSpacing: 1.5,
                      marginBottom: 2,
                    }}
                  >
                    🥊 {slide.comparison.tag}
                  </div>
                )}
                <div style={{ display: "flex", gap: 16 }}>
                  <div
                    style={{
                      flex: 1,
                      display: "flex",
                      flexDirection: "column",
                      backgroundColor: theme.cardBg,
                      border: `2px solid ${theme.cardBorder}`,
                      borderTop: `5px solid ${theme.muted}`,
                      borderRadius: 20,
                      padding: "24px 28px",
                    }}
                  >
                    <span style={{ fontSize: 20, fontWeight: 700, color: theme.muted, marginBottom: 8 }}>
                      {slide.comparison.left_label}
                    </span>
                    <span style={{ fontSize: 28, fontWeight: 800, color: theme.fg, lineHeight: 1.3 }}>
                      {slide.comparison.left_value}
                    </span>
                  </div>

                  <div
                    style={{
                      flex: 1,
                      display: "flex",
                      flexDirection: "column",
                      backgroundColor: theme.cardBg,
                      border: `2px solid ${theme.cardBorder}`,
                      borderTop: `5px solid ${theme.accentPurple}`,
                      borderRadius: 20,
                      padding: "24px 28px",
                      boxShadow: "0 8px 24px rgba(124, 58, 237, 0.08)",
                    }}
                  >
                    <span style={{ fontSize: 20, fontWeight: 700, color: theme.accentPurple, marginBottom: 8 }}>
                      {slide.comparison.right_label}
                    </span>
                    <span style={{ fontSize: 28, fontWeight: 800, color: theme.accentBlue, lineHeight: 1.3 }}>
                      {slide.comparison.right_value}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* 3. Insight / In Parole Povere Widget */}
            {slide.insight && (
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  backgroundColor: theme.cardBg,
                  borderLeft: `8px solid ${theme.accentBlue}`,
                  borderTop: `2px solid ${theme.cardBorder}`,
                  borderRight: `2px solid ${theme.cardBorder}`,
                  borderBottom: `2px solid ${theme.cardBorder}`,
                  borderRadius: "0 22px 22px 0",
                  padding: "28px 34px",
                  marginTop: "auto",
                  marginBottom: 16,
                  boxShadow: "0 8px 24px rgba(0,0,0,0.04)",
                }}
              >
                <span
                  style={{
                    fontSize: 18,
                    fontWeight: 800,
                    color: theme.accentBlue,
                    textTransform: "uppercase",
                    letterSpacing: 1.2,
                    marginBottom: 8,
                  }}
                >
                  {slide.insight.badge || "⚡ IN PAROLE POVERE"}
                </span>
                <div style={{ display: "flex", flexWrap: "wrap", fontSize: 28, lineHeight: 1.48, color: theme.fg }}>
                  {parseFormattedText(slide.insight.text, theme).map((w, i) => (
                    <span key={i} style={{ color: w.color, fontWeight: w.isBold ? 700 : 400, marginRight: "0.24em" }}>
                      {w.text}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* 4. Subtitle Fallback Pill */}
            {!slide.quote && !slide.comparison && !slide.insight && slide.subtitle && slide.body && (
              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  alignItems: "center",
                  backgroundColor: theme.cardBg,
                  borderLeft: `6px solid ${theme.accentBlue}`,
                  borderTop: `2px solid ${theme.cardBorder}`,
                  borderRight: `2px solid ${theme.cardBorder}`,
                  borderBottom: `2px solid ${theme.cardBorder}`,
                  borderRadius: "0 22px 22px 0",
                  padding: "28px 34px",
                  fontSize: 27,
                  lineHeight: 1.45,
                  color: theme.muted,
                  marginTop: "auto",
                  marginBottom: 20,
                }}
              >
                <span style={{ marginRight: 10 }}>💡</span>
                {parseFormattedText(slide.subtitle, theme, theme.muted).map(
                  (w, i) => (
                    <span
                      key={i}
                      style={{
                        color: w.color,
                        fontWeight: w.isBold ? 700 : 400,
                        marginRight: "0.24em",
                      }}
                    >
                      {w.text}
                    </span>
                  ),
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* 3. CHART / VISUAL DATA SLIDE (Top Title + Bar Chart / Big Metric) */}
      {/* ================================================================= */}
      {slide.type === "chart" && (
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            flex: 1,
            paddingTop: 16,
          }}
        >
          {/* Centered Title positioned towards top */}
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              justifyContent: "center",
              textAlign: "center",
              width: "100%",
              fontSize: 58,
              fontWeight: 900,
              lineHeight: 1.15,
              letterSpacing: -1.8,
              marginBottom: 40,
            }}
          >
            {titleWords.map((w, i) => (
              <span
                key={i}
                style={{
                  color: w.color,
                  marginRight: "0.24em",
                  fontWeight: 900,
                }}
              >
                {w.text}
              </span>
            ))}
          </div>

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              flex: 1,
            }}
          >
            {/* Metric / Stat Big Highlight */}
            {slide.chart?.metric_value && (
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  backgroundColor: theme.cardBg,
                  border: `2px solid ${theme.cardBorder}`,
                  borderRadius: 26,
                  padding: "36px 40px",
                  marginBottom: 28,
                  textAlign: "center",
                  boxShadow: "0 10px 25px rgba(0,0,0,0.04)",
                }}
              >
                <div
                  style={{
                    fontSize: 88,
                    fontWeight: 900,
                    color: theme.accentPurple,
                    letterSpacing: -3,
                    lineHeight: 1,
                    marginBottom: 10,
                  }}
                >
                  {slide.chart.metric_value}
                </div>
                <div
                  style={{
                    fontSize: 30,
                    fontWeight: 700,
                    color: theme.fg,
                    marginBottom: 6,
                  }}
                >
                  {slide.chart.metric_label}
                </div>
                {slide.chart.metric_subtext && (
                  <div style={{ fontSize: 23, color: theme.muted }}>
                    {slide.chart.metric_subtext}
                  </div>
                )}
              </div>
            )}

            {/* Visual Comparison Bar Chart */}
            {slide.chart?.items && slide.chart.items.length > 0 && (
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: 20,
                  backgroundColor: theme.cardBg,
                  border: `2px solid ${theme.cardBorder}`,
                  borderRadius: 24,
                  padding: "32px 36px",
                  marginBottom: 20,
                }}
              >
                {slide.chart.items.map((item, idx) => {
                  const pct = item.percentage ?? 60;
                  const isHl = item.highlight ?? idx === 0;
                  return (
                    <div
                      key={idx}
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: 10,
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          fontSize: 26,
                          fontWeight: 600,
                          color: theme.fg,
                        }}
                      >
                        <span>{item.label}</span>
                        <span
                          style={{
                            fontWeight: 800,
                            color: isHl ? theme.accentPurple : theme.fg,
                          }}
                        >
                          {item.value}
                        </span>
                      </div>

                      <div
                        style={{
                          width: "100%",
                          height: 20,
                          borderRadius: 9999,
                          backgroundColor: theme.bg,
                          border: `1.5px solid ${theme.cardBorder}`,
                          overflow: "hidden",
                          display: "flex",
                        }}
                      >
                        <div
                          style={{
                            width: `${Math.min(100, Math.max(8, pct))}%`,
                            height: "100%",
                            borderRadius: 9999,
                            backgroundColor: isHl ? theme.accentPurple : theme.accentBlue,
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {slide.body && (
              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  justifyContent: "center",
                  textAlign: "center",
                  fontSize: 26,
                  color: theme.muted,
                  lineHeight: 1.45,
                  marginTop: "auto",
                  marginBottom: 16,
                }}
              >
                {parseFormattedText(slide.body, theme, theme.muted).map((w, i) => (
                  <span
                    key={i}
                    style={{
                      color: w.color,
                      fontWeight: w.isBold ? 700 : 400,
                      marginRight: "0.24em",
                    }}
                  >
                    {w.text}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* 4. POINT / COMPARISON SLIDE (Top Title + 2 Cards) */}
      {/* ================================================================= */}
      {slide.type === "point" && (
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            flex: 1,
            paddingTop: 16,
          }}
        >
          {/* Centered Title */}
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              justifyContent: "center",
              textAlign: "center",
              width: "100%",
              fontSize: 58,
              fontWeight: 900,
              lineHeight: 1.15,
              letterSpacing: -1.8,
              marginBottom: 44,
            }}
          >
            {titleWords.map((w, i) => (
              <span
                key={i}
                style={{
                  color: w.color,
                  marginRight: "0.24em",
                  fontWeight: 900,
                }}
              >
                {w.text}
              </span>
            ))}
          </div>

          {/* Point cards */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 24,
            }}
          >
            {(slide.points ?? []).map((pt, idx) => (
              <div
                key={idx}
                style={{
                  display: "flex",
                  flexDirection: "column",
                  backgroundColor: theme.cardBg,
                  border: `2px solid ${theme.cardBorder}`,
                  borderRadius: 22,
                  padding: "28px 32px",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 12,
                    marginBottom: 12,
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      width: 36,
                      height: 36,
                      borderRadius: 8,
                      backgroundColor: idx === 0 ? theme.accentPurple : theme.accentBlue,
                      color: "white",
                      fontSize: 18,
                      fontWeight: 900,
                    }}
                  >
                    {idx + 1}
                  </div>
                  <span
                    style={{
                      fontSize: 30,
                      fontWeight: 700,
                      color: theme.fg,
                      letterSpacing: -0.5,
                    }}
                  >
                    {pt.title}
                  </span>
                </div>
                <div
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    fontSize: 26,
                    color: theme.muted,
                    lineHeight: 1.48,
                  }}
                >
                  {parseFormattedText(pt.description, theme, theme.muted).map(
                    (w, i) => (
                      <span
                        key={i}
                        style={{
                          color: w.color,
                          fontWeight: w.isBold ? 700 : 400,
                          marginRight: "0.24em",
                        }}
                      >
                        {w.text}
                      </span>
                    ),
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* 5. TAKEAWAY SLIDE */}
      {/* ================================================================= */}
      {slide.type === "takeaway" && (
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            flex: 1,
            paddingTop: 16,
          }}
        >
          {/* Centered Title */}
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              justifyContent: "center",
              textAlign: "center",
              width: "100%",
              fontSize: 58,
              fontWeight: 900,
              lineHeight: 1.15,
              letterSpacing: -1.8,
              marginBottom: 44,
            }}
          >
            {titleWords.map((w, i) => (
              <span
                key={i}
                style={{
                  color: w.color,
                  marginRight: "0.26em",
                  fontWeight: 900,
                }}
              >
                {w.text}
              </span>
            ))}
          </div>

          {/* Big Spotlight Takeaway Card */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              backgroundColor: theme.cardBg,
              borderLeft: `8px solid ${theme.accentPurple}`,
              borderTop: `2px solid ${theme.cardBorder}`,
              borderRight: `2px solid ${theme.cardBorder}`,
              borderBottom: `2px solid ${theme.cardBorder}`,
              borderRadius: "0 26px 26px 0",
              padding: "44px 44px",
              boxShadow: "0 12px 30px rgba(0,0,0,0.06)",
            }}
          >
            <div
              style={{
                fontSize: 22,
                fontWeight: 700,
                color: theme.accentPurple,
                textTransform: "uppercase",
                letterSpacing: 1.5,
                marginBottom: 18,
              }}
            >
              💡 Insight Chiave
            </div>
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                fontSize: 34,
                lineHeight: 1.55,
                color: theme.fg,
              }}
            >
              {parseFormattedText(
                slide.takeaway || slide.subtitle || slide.body || "",
                theme,
              ).map((w, i) => (
                <span
                  key={i}
                  style={{
                    color: w.color,
                    fontWeight: w.isBold ? 700 : 500,
                    marginRight: "0.26em",
                  }}
                >
                  {w.text}
                </span>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* 6. OUTRO SLIDE (Hero Logo + Centered Title + Instagram-Native Callout) */}
      {/* ================================================================= */}
      {slide.type === "outro" && (
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            textAlign: "center",
            flex: 1,
          }}
        >
          {/* Hero large Logo */}
          <div
            style={{
              width: 116,
              height: 116,
              borderRadius: 28,
              backgroundColor: "#1c79c4",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "white",
              fontWeight: 900,
              fontSize: 62,
              letterSpacing: -2.5,
              marginBottom: 36,
              boxShadow: "0 12px 30px rgba(28, 121, 196, 0.4)",
            }}
          >
            out
          </div>

          {/* Outro headline (Centered) */}
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              justifyContent: "center",
              textAlign: "center",
              width: "100%",
              fontSize: 54,
              fontWeight: 900,
              lineHeight: 1.15,
              letterSpacing: -1.8,
              marginBottom: 18,
            }}
          >
            {titleWords.map((w, i) => (
              <span
                key={i}
                style={{
                  color: w.color,
                  marginRight: "0.24em",
                  fontWeight: 900,
                }}
              >
                {w.text}
              </span>
            ))}
          </div>

          {/* Short subtitle */}
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              justifyContent: "center",
              fontSize: 28,
              color: theme.muted,
              lineHeight: 1.45,
              maxWidth: 780,
              marginBottom: 44,
            }}
          >
            {parseFormattedText(
              slide.subtitle ||
                "Ricevi le migliori analisi su tech, AI e finanza direttamente nella tua casella.",
              theme,
              theme.muted,
            ).map((w, i) => (
              <span
                key={i}
                style={{
                  color: w.color,
                  fontWeight: w.isBold ? 700 : 400,
                  marginRight: "0.24em",
                }}
              >
                {w.text}
              </span>
            ))}
          </div>

          {/* INSTAGRAM-NATIVE EDITORIAL CALLOUT (NO FAKE BUTTONS) */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              backgroundColor: theme.cardBg,
              border: `2px solid ${theme.cardBorder}`,
              borderRadius: 24,
              padding: "32px 40px",
              width: "100%",
              maxWidth: 720,
              boxShadow: "0 10px 25px rgba(0,0,0,0.05)",
            }}
          >
            <div
              style={{
                fontSize: 30,
                fontWeight: 800,
                color: theme.fg,
                marginBottom: 8,
              }}
            >
              {slide.cta?.title || "Iscriviti alla Newsletter"}
            </div>
            <div
              style={{
                fontSize: 22,
                color: theme.muted,
                marginBottom: 16,
              }}
            >
              {slide.cta?.subtitle || "Gratuita · 2 minuti di lettura ogni mattina"}
            </div>
            <div
              style={{
                fontSize: 22,
                fontWeight: 700,
                color: theme.accentBlue,
                letterSpacing: 0.5,
              }}
            >
              {slide.cta?.action_text || "📩 Link in bio su @outlinked"}
            </div>
          </div>
        </div>
      )}

      {/* BOTTOM FOOTER: Minimal subtle pagination dots (ONLY on content slides: not on Cover or Outro) */}
      {!isOutro && !isCover && (
        <div
          style={{
            marginTop: "auto",
            width: "100%",
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            paddingTop: 16,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            {Array.from({ length: totalSlides }).map((_, i) => (
              <div
                key={i}
                style={{
                  width: i === slideIndex ? 32 : 8,
                  height: 8,
                  borderRadius: 4,
                  backgroundColor: i === slideIndex ? theme.accentBlue : theme.cardBorder,
                }}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export async function renderInstagramSlideImage(args: {
  slide: InstagramSlide;
  slideIndex: number;
  totalSlides: number;
  themeType: InstagramTheme;
  textureType: InstagramTexture;
}): Promise<Buffer> {
  const fonts = await loadFonts();

  let memeInfo: { dataUri?: string; width: number; height: number } | undefined;
  if (args.slide.type === "cover" && args.slide.meme_url) {
    try {
      const res = await fetch(args.slide.meme_url);
      if (res.ok) {
        const arrayBuf = await res.arrayBuffer();
        const buffer = Buffer.from(arrayBuf);
        const dimensions = sizeOf(buffer);
        const MAX_W = 920;
        const MAX_H = 860;
        let w = MAX_W;
        let h = 750;
        if (dimensions.width && dimensions.height) {
          const scale = Math.min(MAX_W / dimensions.width, MAX_H / dimensions.height);
          w = Math.round(dimensions.width * scale);
          h = Math.round(dimensions.height * scale);
        }
        const mime = dimensions.type === "png" ? "image/png" : "image/jpeg";
        memeInfo = {
          dataUri: `data:${mime};base64,${buffer.toString("base64")}`,
          width: w,
          height: h,
        };
      }
    } catch (e) {
      console.warn("Meme fetch/dimension failed:", e);
    }
  }

  const response = new ImageResponse(
    SlideJsx({
      slide: args.slide,
      slideIndex: args.slideIndex,
      totalSlides: args.totalSlides,
      themeType: args.themeType,
      textureType: args.textureType,
      memeInfo,
    }),
    {
      width: SLIDE_WIDTH,
      height: SLIDE_HEIGHT,
      fonts: [
        { name: "Inter", data: fonts.bold, style: "normal", weight: 900 },
        { name: "Inter", data: fonts.medium, style: "normal", weight: 600 },
        { name: "Inter", data: fonts.regular, style: "normal", weight: 400 },
      ],
    },
  );

  return Buffer.from(await response.arrayBuffer());
}
