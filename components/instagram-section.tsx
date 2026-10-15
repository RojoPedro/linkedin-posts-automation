"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import type {
  InstagramCarousel,
  InstagramTheme,
  InstagramTexture,
  InstagramSlide,
} from "@/lib/types/database";

interface InstagramSectionProps {
  postId: string;
  initial: InstagramCarousel | null;
}

const TEXTURE_OPTIONS: { id: InstagramTexture; label: string; icon: string }[] = [
  { id: "grid", label: "Quadretti", icon: "▦" },
  { id: "dots", label: "Puntinato", icon: "⁖" },
  { id: "editorial-lines", label: "Righe", icon: "≡" },
  { id: "clean", label: "Pulito", icon: "□" },
  { id: "aurora-mesh", label: "Aurora Glow", icon: "✦" },
];

const THEME_OPTIONS: { id: InstagramTheme; label: string; bg: string }[] = [
  { id: "light", label: "Light", bg: "bg-white text-slate-900 border-slate-300" },
  { id: "dark", label: "Dark Tech", bg: "bg-slate-900 text-white border-slate-700" },
  { id: "royal", label: "Royal Indigo", bg: "bg-indigo-950 text-white border-indigo-800" },
];

export function InstagramSection({ postId, initial }: InstagramSectionProps) {
  const router = useRouter();
  const [carousel, setCarousel] = useState<InstagramCarousel | null>(initial);
  const [activeSlideIndex, setActiveSlideIndex] = useState(0);
  const [busy, setBusy] = useState<"generate" | "save" | "delete" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copiedCaption, setCopiedCaption] = useState(false);
  const [version, setVersion] = useState(0);
  const [activeTab, setActiveTab] = useState<"slide" | "caption">("slide");

  // Local editable draft state
  const [theme, setTheme] = useState<InstagramTheme>(initial?.theme ?? "light");
  const [texture, setTexture] = useState<InstagramTexture>(initial?.texture ?? "grid");
  const [slides, setSlides] = useState<InstagramSlide[]>(initial?.slides ?? []);
  const [caption, setCaption] = useState(initial?.caption ?? "");
  const [hashtags, setHashtags] = useState<string[]>(initial?.hashtags ?? []);

  useEffect(() => {
    if (initial) {
      setCarousel(initial);
      setTheme(initial.theme ?? "light");
      setTexture(initial.texture ?? "grid");
      setSlides(initial.slides ?? []);
      setCaption(initial.caption ?? "");
      setHashtags(initial.hashtags ?? []);
    }
  }, [initial]);

  const hasCarousel = carousel && slides.length > 0;
  const currentSlide = slides[activeSlideIndex] ?? null;

  const isDirty =
    JSON.stringify({ theme, texture, slides, caption, hashtags }) !==
    JSON.stringify({
      theme: carousel?.theme ?? "light",
      texture: carousel?.texture ?? "grid",
      slides: carousel?.slides ?? [],
      caption: carousel?.caption ?? "",
      hashtags: carousel?.hashtags ?? [],
    });

  async function handleGenerate() {
    setBusy("generate");
    setError(null);
    try {
      const res = await fetch(`/api/posts/${postId}/instagram`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Errore generazione carosello");
      setCarousel(data.carousel);
      setTheme(data.carousel.theme);
      setTexture(data.carousel.texture);
      setSlides(data.carousel.slides);
      setCaption(data.carousel.caption);
      setHashtags(data.carousel.hashtags);
      setActiveSlideIndex(0);
      setVersion((v) => v + 1);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  }

  async function handleSave() {
    if (!isDirty) return;
    setBusy("save");
    setError(null);
    try {
      const res = await fetch(`/api/posts/${postId}/instagram`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          theme,
          texture,
          slides,
          caption,
          hashtags,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Errore salvataggio");
      setCarousel(data.carousel);
      setVersion((v) => v + 1);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  }

  async function handleDelete() {
    setBusy("delete");
    setError(null);
    try {
      const res = await fetch(`/api/posts/${postId}/instagram`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Errore cancellazione");
      setCarousel(null);
      setSlides([]);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  }

  function updateCurrentSlide(partial: Partial<InstagramSlide>) {
    if (!currentSlide) return;
    const newSlides = [...slides];
    newSlides[activeSlideIndex] = { ...currentSlide, ...partial };
    setSlides(newSlides);
  }

  function updatePoint(pointIdx: number, key: "title" | "description", value: string) {
    if (!currentSlide) return;
    const points = [...(currentSlide.points ?? [])];
    if (points[pointIdx]) {
      points[pointIdx] = { ...points[pointIdx], [key]: value };
      updateCurrentSlide({ points });
    }
  }

  function handleCopyCaption() {
    const formattedTags = hashtags
      .map((tag) => (tag.startsWith("#") ? tag : `#${tag}`))
      .join(" ");
    const fullText = `${caption}\n\n.\n.\n.\n${formattedTags}\n\n#outlinked @outlinked`;
    navigator.clipboard.writeText(fullText.trim());
    setCopiedCaption(true);
    setTimeout(() => setCopiedCaption(false), 2500);
  }

  if (!hasCarousel) {
    return (
      <div className="rounded-xl border border-dashed border-border bg-card/60 p-8 text-center transition-all hover:bg-card">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-accent/10 text-xl font-black text-accent">
          IG
        </div>
        <h4 className="text-base font-semibold text-foreground">
          Carosello Instagram (Stile DataPizza / Outlinked)
        </h4>
        <p className="mx-auto mt-1 max-w-md text-xs text-muted">
          Genera automaticamente una sequenza di slide 1080x1350px con titolo claim, badge logo, texture di sfondo personalizzabili (quadretti, puntinato, clean) e caption Instagram completa.
        </p>
        <button
          onClick={handleGenerate}
          disabled={busy !== null}
          className="mt-5 inline-flex items-center gap-2 rounded-lg bg-accent px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-all hover:opacity-90 disabled:opacity-50"
        >
          {busy === "generate" ? (
            <>
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
              Generazione Carosello in corso…
            </>
          ) : (
            <>
              <span>✨</span>
              Genera Carosello Instagram con AI
            </>
          )}
        </button>
        {error && <p className="mt-3 text-xs text-red-500">⚠ {error}</p>}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 rounded-xl border border-border bg-card p-4">
      {/* HEADER CONTROLS: THEME, TEXTURE & TABS */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-muted">
            Texture:
          </span>
          <div className="flex flex-wrap items-center gap-1">
            {TEXTURE_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                onClick={() => setTexture(opt.id)}
                className={`flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-all ${
                  texture === opt.id
                    ? "bg-accent text-white shadow-sm"
                    : "border border-border bg-background text-muted-foreground hover:bg-muted/10"
                }`}
              >
                <span>{opt.icon}</span>
                <span>{opt.label}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-muted">
            Tema:
          </span>
          <div className="flex items-center gap-1">
            {THEME_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                onClick={() => setTheme(opt.id)}
                className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-all ${
                  theme === opt.id
                    ? "ring-2 ring-accent ring-offset-1"
                    : "opacity-70 hover:opacity-100"
                } ${opt.bg}`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* MAIN TWO-COLUMN WORKSPACE */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* LEFT COLUMN: LIVE SLIDE PREVIEW & NAVIGATION (5 Cols) */}
        <div className="flex flex-col gap-3 lg:col-span-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-muted">
              Anteprima Slide {activeSlideIndex + 1} di {slides.length}
            </span>
            <div className="flex items-center gap-1">
              <button
                onClick={() => setActiveSlideIndex((i) => Math.max(0, i - 1))}
                disabled={activeSlideIndex === 0}
                className="flex h-7 w-7 items-center justify-center rounded border border-border bg-background text-xs font-bold hover:bg-muted/10 disabled:opacity-40"
              >
                ◀
              </button>
              <span className="px-1 text-xs font-semibold text-foreground">
                {activeSlideIndex + 1}/{slides.length}
              </span>
              <button
                onClick={() =>
                  setActiveSlideIndex((i) => Math.min(slides.length - 1, i + 1))
                }
                disabled={activeSlideIndex === slides.length - 1}
                className="flex h-7 w-7 items-center justify-center rounded border border-border bg-background text-xs font-bold hover:bg-muted/10 disabled:opacity-40"
              >
                ▶
              </button>
            </div>
          </div>

          {/* Slide Preview Image (4:5 ratio) */}
          <div className="relative aspect-[4/5] w-full overflow-hidden rounded-xl border border-border bg-black/5 shadow-inner">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              key={`${activeSlideIndex}-${version}-${theme}-${texture}`}
              src={`/api/posts/${postId}/instagram/slide/${activeSlideIndex}?v=${version}&theme=${theme}&texture=${texture}`}
              alt={`Slide ${activeSlideIndex + 1}`}
              className="h-full w-full object-contain"
            />
          </div>

          {/* Thumbnails list */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1 pt-1">
            {slides.map((s, idx) => (
              <button
                key={s.id || idx}
                onClick={() => setActiveSlideIndex(idx)}
                className={`relative flex-shrink-0 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-all ${
                  idx === activeSlideIndex
                    ? "border-accent bg-accent/15 text-accent shadow-sm"
                    : "border-border bg-background text-muted hover:border-muted"
                }`}
              >
                <div className="flex items-center gap-1">
                  <span>{idx + 1}.</span>
                  <span className="capitalize">{s.type}</span>
                </div>
              </button>
            ))}
          </div>

          {/* Action Download Buttons */}
          <div className="mt-1 flex flex-col gap-2">
            <div className="grid grid-cols-2 gap-2">
              <a
                href={`/api/posts/${postId}/instagram/export-canva`}
                download={`${postId}-canva-editable.pdf`}
                target="_blank"
                rel="noreferrer"
                className="flex items-center justify-center gap-1.5 rounded-lg bg-gradient-to-r from-purple-600 to-blue-600 py-2.5 text-xs font-bold text-white shadow-md transition-all hover:opacity-95"
              >
                <span>🎨</span>
                <span>PDF Canva</span>
              </a>

              <a
                href={`/api/posts/${postId}/linkedin/export-pdf`}
                download={`${postId}-linkedin-carousel.pdf`}
                target="_blank"
                rel="noreferrer"
                className="flex items-center justify-center gap-1.5 rounded-lg bg-gradient-to-r from-blue-600 to-cyan-600 py-2.5 text-xs font-bold text-white shadow-md transition-all hover:opacity-95"
              >
                <span>📄</span>
                <span>PDF LinkedIn</span>
              </a>
            </div>

            <div className="flex items-center gap-2">
              <a
                href={`/api/posts/${postId}/instagram/slide/${activeSlideIndex}?v=${version}&theme=${theme}&texture=${texture}`}
                download={`slide-${activeSlideIndex + 1}.png`}
                target="_blank"
                rel="noreferrer"
                className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-border bg-background py-1.5 text-xs font-medium text-foreground hover:bg-muted/10"
              >
                <span>📥</span>
                <span>Slide {activeSlideIndex + 1} (PNG)</span>
              </a>

              <a
                href={`/api/posts/${postId}/instagram/download-zip`}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-accent/40 bg-accent/10 py-1.5 text-xs font-semibold text-accent hover:bg-accent/20"
              >
                <span>📦</span>
                <span>Tutte (.ZIP)</span>
              </a>
            </div>
            
            <p className="text-center text-[10px] text-muted">
              💡 <strong>Tip Canva:</strong> Trascina il file PDF su <em>canva.com</em> per avere tutti i testi e immagini editabili e spostabili col mouse!
            </p>
          </div>
        </div>

        {/* RIGHT COLUMN: EDITOR FOR CURRENT SLIDE & CAPTION (7 Cols) */}
        <div className="flex flex-col gap-3 lg:col-span-7">
          {/* Subtabs switcher */}
          <div className="flex items-center gap-2 border-b border-border pb-2">
            <button
              onClick={() => setActiveTab("slide")}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-all ${
                activeTab === "slide"
                  ? "bg-accent/15 text-accent"
                  : "text-muted hover:text-foreground"
              }`}
            >
              ✏️ Modifica Slide {activeSlideIndex + 1} ({currentSlide?.type})
            </button>
            <button
              onClick={() => setActiveTab("caption")}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-all ${
                activeTab === "caption"
                  ? "bg-accent/15 text-accent"
                  : "text-muted hover:text-foreground"
              }`}
            >
              📝 Caption & Hashtags Instagram
            </button>
          </div>

          {/* TAB 1: SLIDE CONTENT EDITOR */}
          {activeTab === "slide" && currentSlide && (
            <div className="flex flex-col gap-3 rounded-lg border border-border bg-background p-3">
              {/* Slide Type and Per-Slide Background Customization */}
              <div className="grid gap-2 sm:grid-cols-3">
                <label className="flex flex-col gap-1 text-xs">
                  <span className="font-medium text-muted">Tipo Slide</span>
                  <select
                    value={currentSlide.type}
                    onChange={(e) =>
                      updateCurrentSlide({
                        type: e.target.value as InstagramSlide["type"],
                      })
                    }
                    className="rounded-md border border-border bg-card px-2.5 py-1.5 text-xs font-semibold"
                  >
                    <option value="cover">Cover (Hook + Meme)</option>
                    <option value="text">Testo / Storia (Editoriale fluido)</option>
                    <option value="chart">Grafico / Dati Visivi (Bar / Metric)</option>
                    <option value="point">Punti (Confronto a schede)</option>
                    <option value="takeaway">Takeaway (Spotlight Insight)</option>
                    <option value="outro">Outro (Chiusura & 1 CTA)</option>
                  </select>
                </label>

                <label className="flex flex-col gap-1 text-xs">
                  <span className="font-medium text-muted">Texture Slide</span>
                  <select
                    value={currentSlide.texture ?? ""}
                    onChange={(e) =>
                      updateCurrentSlide({
                        texture: (e.target.value || undefined) as InstagramTexture | undefined,
                      })
                    }
                    className="rounded-md border border-border bg-card px-2.5 py-1.5 text-xs"
                  >
                    <option value="">Globale ({texture})</option>
                    <option value="grid">▦ Quadretti</option>
                    <option value="dots">⁖ Puntinato</option>
                    <option value="editorial-lines">≡ Righe</option>
                    <option value="clean">□ Pulito</option>
                    <option value="aurora-mesh">✦ Aurora Glow</option>
                  </select>
                </label>

                <label className="flex flex-col gap-1 text-xs">
                  <span className="font-medium text-muted">Tema Slide</span>
                  <select
                    value={currentSlide.theme ?? ""}
                    onChange={(e) =>
                      updateCurrentSlide({
                        theme: (e.target.value || undefined) as InstagramTheme | undefined,
                      })
                    }
                    className="rounded-md border border-border bg-card px-2.5 py-1.5 text-xs"
                  >
                    <option value="">Globale ({theme})</option>
                    <option value="light">Light Editorial</option>
                    <option value="dark">Dark Tech</option>
                    <option value="royal">Royal Indigo</option>
                  </select>
                </label>
              </div>

              {/* Cover Meme URL */}
              {currentSlide.type === "cover" && (
                <label className="flex flex-col gap-1 text-xs">
                  <span className="font-medium text-muted">URL Meme (collegato automaticamente)</span>
                  <input
                    value={currentSlide.meme_url ?? ""}
                    onChange={(e) => updateCurrentSlide({ meme_url: e.target.value })}
                    placeholder="https://i.imgflip.com/..."
                    className="rounded-md border border-border bg-card px-2.5 py-1.5 text-xs font-mono"
                  />
                </label>
              )}

              {/* Title Input with Highlight note */}
              <label className="flex flex-col gap-1 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-medium text-muted">
                    Titolo Slide (usa 2 [[espressioni]] per colorare le keyword in viola e blu)
                  </span>
                </div>
                <textarea
                  value={currentSlide.title}
                  onChange={(e) => updateCurrentSlide({ title: e.target.value })}
                  rows={2}
                  className="rounded-md border border-border bg-card px-2.5 py-1.5 text-sm font-semibold text-center"
                />
              </label>

              {/* Formatting Helper Tip */}
              <div className="rounded-md bg-muted/10 px-2.5 py-1 text-[11px] text-muted">
                💡 <strong>Tip:</strong> Usa <code>**parola**</code> per mettere in grassetto nei testi e <code>[[parola]]</code> per colorarla.
              </div>

              {/* Narrative Body Text if text or chart slide */}
              {(currentSlide.type === "text" || currentSlide.type === "chart") && (
                <label className="flex flex-col gap-1 text-xs">
                  <span className="font-medium text-muted">Testo Paragrafo (usa **grassetto** per spezzare il testo)</span>
                  <textarea
                    value={currentSlide.body ?? ""}
                    onChange={(e) => updateCurrentSlide({ body: e.target.value })}
                    rows={3}
                    placeholder="Scrivi qui la spiegazione narrativa fluida..."
                    className="rounded-md border border-border bg-card px-2.5 py-1.5 text-xs leading-relaxed"
                  />
                </label>
              )}

              {/* Quote Editor if present */}
              {currentSlide.type === "text" && currentSlide.quote && (
                <div className="flex flex-col gap-2 rounded-lg border border-purple-500/30 bg-purple-500/5 p-3 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-purple-600 dark:text-purple-400">💬 Card Citazione / Tweet:</span>
                    <button
                      type="button"
                      onClick={() => updateCurrentSlide({ quote: undefined })}
                      className="text-[11px] text-muted hover:text-red-500"
                    >
                      ✕ Rimuovi
                    </button>
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <input
                      value={currentSlide.quote.author}
                      onChange={(e) =>
                        updateCurrentSlide({
                          quote: { ...(currentSlide.quote ?? { text: "" }), author: e.target.value },
                        })
                      }
                      placeholder="Autore (es. Sam Altman)"
                      className="rounded border border-border bg-background px-2 py-1 text-xs font-semibold"
                    />
                    <input
                      value={currentSlide.quote.handle ?? ""}
                      onChange={(e) =>
                        updateCurrentSlide({
                          quote: { ...(currentSlide.quote ?? { author: "", text: "" }), handle: e.target.value },
                        })
                      }
                      placeholder="Handle (es. @sama)"
                      className="rounded border border-border bg-background px-2 py-1 text-xs font-mono"
                    />
                  </div>
                  <textarea
                    value={currentSlide.quote.text}
                    onChange={(e) =>
                      updateCurrentSlide({
                        quote: { ...(currentSlide.quote ?? { author: "" }), text: e.target.value },
                      })
                    }
                    placeholder="Citazione / Hot Take..."
                    rows={2}
                    className="rounded border border-border bg-background px-2 py-1 text-xs"
                  />
                </div>
              )}

              {/* Comparison Editor if present */}
              {currentSlide.type === "text" && currentSlide.comparison && (
                <div className="flex flex-col gap-2 rounded-lg border border-accent/30 bg-accent/5 p-3 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-accent">🥊 Pillola Confronto Diretto:</span>
                    <button
                      type="button"
                      onClick={() => updateCurrentSlide({ comparison: undefined })}
                      className="text-[11px] text-muted hover:text-red-500"
                    >
                      ✕ Rimuovi
                    </button>
                  </div>
                  <input
                    value={currentSlide.comparison.tag ?? "IL CONFRONTO"}
                    onChange={(e) =>
                      updateCurrentSlide({
                        comparison: { ...(currentSlide.comparison ?? { left_label: "", left_value: "", right_label: "", right_value: "" }), tag: e.target.value },
                      })
                    }
                    placeholder="Etichetta (es. PRIMA vs ORA)"
                    className="rounded border border-border bg-background px-2 py-1 text-xs font-bold"
                  />
                  <div className="grid gap-2 sm:grid-cols-2">
                    <div className="flex flex-col gap-1 rounded border border-border bg-background p-2">
                      <span className="text-[10px] font-bold text-muted">Scenario A</span>
                      <input
                        value={currentSlide.comparison.left_label}
                        onChange={(e) =>
                          updateCurrentSlide({
                            comparison: { ...(currentSlide.comparison ?? { left_value: "", right_label: "", right_value: "" }), left_label: e.target.value },
                          })
                        }
                        placeholder="Es. Prima"
                        className="rounded border border-border bg-card px-1.5 py-0.5 text-xs font-semibold"
                      />
                      <input
                        value={currentSlide.comparison.left_value}
                        onChange={(e) =>
                          updateCurrentSlide({
                            comparison: { ...(currentSlide.comparison ?? { left_label: "", right_label: "", right_value: "" }), left_value: e.target.value },
                          })
                        }
                        placeholder="Es. $100M+ e 6 mesi"
                        className="rounded border border-border bg-card px-1.5 py-0.5 text-xs"
                      />
                    </div>
                    <div className="flex flex-col gap-1 rounded border border-accent/40 bg-accent/10 p-2">
                      <span className="text-[10px] font-bold text-accent">Scenario B (Highlight)</span>
                      <input
                        value={currentSlide.comparison.right_label}
                        onChange={(e) =>
                          updateCurrentSlide({
                            comparison: { ...(currentSlide.comparison ?? { left_label: "", left_value: "", right_value: "" }), right_label: e.target.value },
                          })
                        }
                        placeholder="Es. Ora"
                        className="rounded border border-border bg-card px-1.5 py-0.5 text-xs font-semibold"
                      />
                      <input
                        value={currentSlide.comparison.right_value}
                        onChange={(e) =>
                          updateCurrentSlide({
                            comparison: { ...(currentSlide.comparison ?? { left_label: "", left_value: "", right_label: "" }), right_value: e.target.value },
                          })
                        }
                        placeholder="Es. $5.5M e 2 mesi"
                        className="rounded border border-border bg-card px-1.5 py-0.5 text-xs"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Insight Editor if present */}
              {currentSlide.type === "text" && currentSlide.insight && (
                <div className="flex flex-col gap-2 rounded-lg border border-accent/30 bg-accent/5 p-3 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-accent">⚡ Box &quot;In Parole Povere&quot;:</span>
                    <button
                      type="button"
                      onClick={() => updateCurrentSlide({ insight: undefined })}
                      className="text-[11px] text-muted hover:text-red-500"
                    >
                      ✕ Rimuovi
                    </button>
                  </div>
                  <input
                    value={currentSlide.insight.badge}
                    onChange={(e) =>
                      updateCurrentSlide({
                        insight: { ...(currentSlide.insight ?? { text: "" }), badge: e.target.value },
                      })
                    }
                    placeholder="Badge (es. ⚡ COSA CAMBIA)"
                    className="rounded border border-border bg-background px-2 py-1 text-xs font-bold"
                  />
                  <textarea
                    value={currentSlide.insight.text}
                    onChange={(e) =>
                      updateCurrentSlide({
                        insight: { ...(currentSlide.insight ?? { badge: "" }), text: e.target.value },
                      })
                    }
                    placeholder="Spiegazione d'impatto..."
                    rows={2}
                    className="rounded border border-border bg-background px-2 py-1 text-xs"
                  />
                </div>
              )}

              {/* Chart Editor if chart */}
              {currentSlide.type === "chart" && (
                <div className="flex flex-col gap-2 rounded-lg border border-accent/30 bg-accent/5 p-3 text-xs">
                  <span className="font-bold text-accent">📊 Configurazione Grafico / Dati:</span>
                  
                  {/* Metric Value & Label */}
                  <div className="grid gap-2 sm:grid-cols-2">
                    <label className="flex flex-col gap-0.5">
                      <span className="text-muted">Metrica Grande (es. -90% o €1.539)</span>
                      <input
                        value={currentSlide.chart?.metric_value ?? ""}
                        onChange={(e) =>
                          updateCurrentSlide({
                            chart: {
                              type: currentSlide.chart?.type ?? "metric",
                              ...(currentSlide.chart ?? {}),
                              metric_value: e.target.value,
                            },
                          })
                        }
                        placeholder="-90%"
                        className="rounded border border-border bg-background px-2 py-1 text-xs font-bold"
                      />
                    </label>
                    <label className="flex flex-col gap-0.5">
                      <span className="text-muted">Etichetta Metrica</span>
                      <input
                        value={currentSlide.chart?.metric_label ?? ""}
                        onChange={(e) =>
                          updateCurrentSlide({
                            chart: {
                              type: currentSlide.chart?.type ?? "metric",
                              ...(currentSlide.chart ?? {}),
                              metric_label: e.target.value,
                            },
                          })
                        }
                        placeholder="Costi di Training Abbattuti"
                        className="rounded border border-border bg-background px-2 py-1 text-xs"
                      />
                    </label>
                  </div>

                  {/* Subtext */}
                  <label className="flex flex-col gap-0.5">
                    <span className="text-muted">Sottotesto / Dettaglio</span>
                    <input
                      value={currentSlide.chart?.metric_subtext ?? ""}
                      onChange={(e) =>
                        updateCurrentSlide({
                          chart: {
                            type: currentSlide.chart?.type ?? "metric",
                            ...(currentSlide.chart ?? {}),
                            metric_subtext: e.target.value,
                          },
                        })
                      }
                      placeholder="Rispetto ai modelli tradizionali di frontiera"
                      className="rounded border border-border bg-background px-2 py-1 text-xs"
                    />
                  </label>
                </div>
              )}

              {/* Subtitle if cover or text or outro */}
              {(currentSlide.type === "cover" || currentSlide.type === "text" || currentSlide.type === "outro") && (
                <label className="flex flex-col gap-1 text-xs">
                  <span className="font-medium text-muted">Sottotitolo / Didascalia</span>
                  <textarea
                    value={currentSlide.subtitle ?? ""}
                    onChange={(e) => updateCurrentSlide({ subtitle: e.target.value })}
                    rows={2}
                    className="rounded-md border border-border bg-card px-2.5 py-1.5 text-xs"
                  />
                </label>
              )}

              {/* Single CTA Editor if outro */}
              {currentSlide.type === "outro" && (
                <div className="flex flex-col gap-2 rounded-lg border border-accent/30 bg-accent/5 p-3 text-xs">
                  <span className="font-bold text-accent">🎯 UNICA Call to Action (CTA):</span>
                  <label className="flex flex-col gap-0.5">
                    <span className="text-muted">Titolo CTA</span>
                    <input
                      value={currentSlide.cta?.title ?? "Iscriviti alla Newsletter"}
                      onChange={(e) =>
                        updateCurrentSlide({
                          cta: {
                            ...(currentSlide.cta ?? { title: "" }),
                            title: e.target.value,
                          },
                        })
                      }
                      className="rounded border border-border bg-background px-2 py-1 text-xs font-semibold"
                    />
                  </label>
                  <label className="flex flex-col gap-0.5">
                    <span className="text-muted">Sottotitolo CTA</span>
                    <input
                      value={currentSlide.cta?.subtitle ?? "Gratuita · 2 min di lettura ogni mattina"}
                      onChange={(e) =>
                        updateCurrentSlide({
                          cta: {
                            ...(currentSlide.cta ?? { title: "" }),
                            subtitle: e.target.value,
                          },
                        })
                      }
                      className="rounded border border-border bg-background px-2 py-1 text-xs"
                    />
                  </label>
                  <label className="flex flex-col gap-0.5">
                    <span className="text-muted">Testo Azione / Instagram Prompt</span>
                    <input
                      value={currentSlide.cta?.action_text ?? "📩 Link in bio su @outlinked"}
                      onChange={(e) =>
                        updateCurrentSlide({
                          cta: {
                            ...(currentSlide.cta ?? { title: "" }),
                            action_text: e.target.value,
                          },
                        })
                      }
                      className="rounded border border-border bg-background px-2 py-1 text-xs font-mono"
                    />
                  </label>
                </div>
              )}

              {/* Takeaway text if takeaway */}
              {currentSlide.type === "takeaway" && (
                <label className="flex flex-col gap-1 text-xs">
                  <span className="font-medium text-muted">Testo Takeaway Spotlight (usa **grassetto**)</span>
                  <textarea
                    value={currentSlide.takeaway ?? ""}
                    onChange={(e) => updateCurrentSlide({ takeaway: e.target.value })}
                    rows={3}
                    className="rounded-md border border-border bg-card px-2.5 py-1.5 text-xs"
                  />
                </label>
              )}

              {/* Points Editor if point */}
              {currentSlide.type === "point" && (
                <div className="flex flex-col gap-2">
                  <span className="text-xs font-bold text-muted">
                    Punti della Slide ({currentSlide.points?.length ?? 0}):
                  </span>
                  {(currentSlide.points ?? []).map((pt, pIdx) => (
                    <div
                      key={pIdx}
                      className="flex flex-col gap-1.5 rounded-md border border-border bg-card p-2.5"
                    >
                      <div className="flex items-center gap-2">
                        <span className="flex h-5 w-5 items-center justify-center rounded bg-accent/20 text-xs font-bold text-accent">
                          {pIdx + 1}
                        </span>
                        <input
                          value={pt.title}
                          onChange={(e) => updatePoint(pIdx, "title", e.target.value)}
                          placeholder="Titolo punto..."
                          className="flex-1 rounded border border-border bg-background px-2 py-1 text-xs font-semibold"
                        />
                      </div>
                      <textarea
                        value={pt.description}
                        onChange={(e) => updatePoint(pIdx, "description", e.target.value)}
                        placeholder="Descrizione sintetica..."
                        rows={2}
                        className="rounded border border-border bg-background px-2 py-1 text-xs"
                      />
                    </div>
                  ))}
                  </div>
                )}
            </div>
          )}

          {/* TAB 2: CAPTION & HASHTAGS */}
          {activeTab === "caption" && (
            <div className="flex flex-col gap-3 rounded-lg border border-border bg-background p-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-muted">
                  Caption Post Instagram
                </span>
                <button
                  onClick={handleCopyCaption}
                  className="flex items-center gap-1.5 rounded-md bg-accent px-3 py-1 text-xs font-semibold text-white shadow-sm hover:opacity-90"
                >
                  <span>{copiedCaption ? "✓ Copiata!" : "📋 Copia Caption + Hashtags"}</span>
                </button>
              </div>

              <textarea
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                rows={8}
                placeholder="Scrivi qui la caption Instagram..."
                className="rounded-md border border-border bg-card p-2.5 text-xs leading-relaxed"
              />

              <label className="flex flex-col gap-1 text-xs">
                <span className="font-medium text-muted">Hashtags (separati da spazio o virgola)</span>
                <input
                  value={hashtags.map((h) => (h.startsWith("#") ? h : `#${h}`)).join(" ")}
                  onChange={(e) => {
                    const raw = e.target.value;
                    const parsed = raw
                      .split(/[\s,]+/)
                      .map((t) => t.replace(/^#/, "").trim())
                      .filter(Boolean);
                    setHashtags(parsed);
                  }}
                  className="rounded-md border border-border bg-card px-2.5 py-1.5 text-xs font-mono"
                />
              </label>
            </div>
          )}
        </div>
      </div>

      {/* FOOTER ACTIONS BAR */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
        <div className="text-xs text-muted">
          {isDirty ? (
            <span className="font-semibold text-amber-500">● Modifiche non salvate</span>
          ) : (
            <span>✓ Carosello sincronizzato</span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleDelete}
            disabled={busy !== null}
            className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-muted hover:bg-muted/10 disabled:opacity-50"
          >
            {busy === "delete" ? "Cancellando…" : "Rimuovi"}
          </button>

          <button
            onClick={handleGenerate}
            disabled={busy !== null}
            className="rounded-lg border border-border px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-muted/10 disabled:opacity-50"
          >
            {busy === "generate" ? "Rigenerando…" : "✨ Rigenera con AI"}
          </button>

          <a
            href={`/api/posts/${postId}/instagram/export-canva`}
            download={`${postId}-canva-editable.pdf`}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-1.5 rounded-lg border border-purple-500/40 bg-purple-500/10 px-3 py-1.5 text-xs font-bold text-purple-600 hover:bg-purple-500/20 dark:text-purple-400"
          >
            <span>🎨</span>
            <span>PDF Canva</span>
          </a>

          <a
            href={`/api/posts/${postId}/linkedin/export-pdf`}
            download={`${postId}-linkedin-carousel.pdf`}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-1.5 rounded-lg border border-blue-500/40 bg-blue-500/10 px-3 py-1.5 text-xs font-bold text-blue-600 hover:bg-blue-500/20 dark:text-blue-400"
          >
            <span>📄</span>
            <span>PDF LinkedIn</span>
          </a>

          <a
            href={`/api/posts/${postId}/instagram/download-zip`}
            className="flex items-center gap-1.5 rounded-lg border border-accent/40 bg-accent/10 px-3 py-1.5 text-xs font-semibold text-accent hover:bg-accent/20"
          >
            <span>📦</span>
            <span>Scarica ZIP (PNG)</span>
          </a>

          <button
            onClick={handleSave}
            disabled={busy !== null || !isDirty}
            className="rounded-lg bg-accent px-4 py-1.5 text-xs font-bold text-white shadow-sm hover:opacity-90 disabled:opacity-50"
          >
            {busy === "save" ? "Salvando…" : "Salva Modifiche"}
          </button>
        </div>
      </div>

      {error && <p className="text-xs text-red-500">⚠ {error}</p>}
    </div>
  );
}
