"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { ImageSection, type ImageData } from "@/components/image-section";
import { InstagramSection } from "@/components/instagram-section";
import { TopicBadge } from "@/components/topic-badge";
import type { InstagramCarousel } from "@/lib/types/database";

export interface DraftPost {
  id: string;
  created_at: string;
  status: "pending" | "draft" | "scheduled" | "published" | "archived";
  scheduled_for?: string | null;
  topic: string;
  source_title: string | null;
  source_url: string | null;
  source_text: string;
  source_pub_date: string | null;
  generated_post: string | null;
  is_favorite: boolean;
  is_read: boolean;
  image: ImageData;
  instagram_carousel?: InstagramCarousel | null;
  tldr?: string[] | null;
  critical_analysis?: string | null;
  takeaway?: string | null;
  poll_question?: string | null;
}

type BusyAction = "generate" | "publish" | "delete" | "save" | "schedule" | null;
type ConfirmAction = "publish" | "delete" | null;

export function DraftRow({ post }: { post: DraftPost }) {
  const router = useRouter();
  const [expanded, setExpanded] = useState(false);
  const [mediaTab, setMediaTab] = useState<"linkedin" | "instagram">("linkedin");
  // Textarea UNCONTROLLED (ref + defaultValue): un controlled value resetta
  // la undo-history nativa del browser ad ogni keystroke -> ctrl-z cancellava
  // lettera per lettera. Con uncontrolled l'undo torna parola-per-parola.
  const textRef = useRef<HTMLTextAreaElement>(null);
  const [savedText, setSavedText] = useState(post.generated_post ?? "");
  const [charCount, setCharCount] = useState((post.generated_post ?? "").length);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState<BusyAction>(null);
  const [confirming, setConfirming] = useState<ConfirmAction>(null);
  const [justSaved, setJustSaved] = useState(false);
  const [favorite, setFavorite] = useState(post.is_favorite);
  const [read, setRead] = useState(post.is_read);
  const [skipNewsletter, setSkipNewsletter] = useState(false);
  const [showSchedulePicker, setShowSchedulePicker] = useState(false);
  const [scheduleTime, setScheduleTime] = useState(() => {
    if (post.scheduled_for) {
      const d = new Date(post.scheduled_for);
      const year = d.getFullYear();
      const month = String(d.getMonth() + 1).padStart(2, "0");
      const day = String(d.getDate()).padStart(2, "0");
      const hours = String(d.getHours()).padStart(2, "0");
      const minutes = String(d.getMinutes()).padStart(2, "0");
      return `${year}-${month}-${day}T${hours}:${minutes}`;
    }
    const d = new Date();
    if (d.getHours() >= 8) {
      d.setDate(d.getDate() + 1);
    }
    d.setHours(8, 30, 0, 0);
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    const hours = String(d.getHours()).padStart(2, "0");
    const minutes = String(d.getMinutes()).padStart(2, "0");
    return `${year}-${month}-${day}T${hours}:${minutes}`;
  });
  const [error, setError] = useState<string | null>(null);

  function handleToggleExpand() {
    const opening = !expanded;
    setExpanded(opening);
    if (opening && !read) {
      setRead(true); // ottimistico: nasconde il badge NUOVO
      void fetch(`/api/posts/${post.id}/read`, { method: "POST" }).then(() => router.refresh());
    }
  }

  async function toggleFavorite() {
    const next = !favorite;
    setFavorite(next); // optimistic
    if (next) setRead(true); // mettere tra i preferiti = non piu' nuovo
    try {
      const res = await fetch(`/api/posts/${post.id}/favorite`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ favorite: next }),
      });
      if (!res.ok) throw new Error("errore");
      router.refresh();
    } catch {
      setFavorite(!next); // revert
    }
  }

  function readText(): string {
    return textRef.current?.value ?? "";
  }
  function onTextInput() {
    const v = readText();
    setCharCount(v.length);
    setDirty(v !== savedText);
  }
  function setTextValue(v: string) {
    if (textRef.current) textRef.current.value = v;
    setSavedText(v);
    setCharCount(v.length);
    setDirty(false);
  }

  // Auto-revert dello stato "conferma" dopo 4 secondi senza click
  useEffect(() => {
    if (!confirming) return;
    const t = setTimeout(() => setConfirming(null), 4000);
    return () => clearTimeout(t);
  }, [confirming]);

  async function handleGenerate() {
    setBusy("generate");
    setError(null);
    try {
      const res = await fetch(`/api/posts/${post.id}/generate`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "errore");
      setTextValue(data.generated_post);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  }

  async function handleSave() {
    if (!dirty) return;
    const text = readText();
    setBusy("save");
    setError(null);
    try {
      const res = await fetch(`/api/posts/${post.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "errore");
      setSavedText(text);
      setDirty(false);
      setJustSaved(true);
      setTimeout(() => setJustSaved(false), 1800);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  }

  async function handlePublish() {
    if (confirming !== "publish") {
      setConfirming("publish");
      return;
    }
    setConfirming(null);
    setBusy("publish");
    setError(null);
    try {
      const res = await fetch(`/api/posts/${post.id}/publish`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: readText(), skip_newsletter: skipNewsletter }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "errore");
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  }

  async function handleSchedule() {
    if (!scheduleTime) return;
    setBusy("schedule");
    setError(null);
    try {
      const dateObj = new Date(scheduleTime);
      const res = await fetch(`/api/posts/${post.id}/schedule`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ publishAt: dateObj.toISOString() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Errore durante la programmazione");
      setShowSchedulePicker(false);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  }

  async function handleUnschedule() {
    setBusy("schedule");
    setError(null);
    try {
      const res = await fetch(`/api/posts/${post.id}/schedule`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Errore annullamento programmazione");
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  }

  async function handleDelete() {
    if (confirming !== "delete") {
      setConfirming("delete");
      return;
    }
    setConfirming(null);
    setBusy("delete");
    setError(null);
    try {
      const res = await fetch(`/api/posts/${post.id}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "errore");
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setBusy(null);
    }
  }

  const pubDate = post.source_pub_date ? new Date(post.source_pub_date) : new Date(post.created_at);
  const ageDays = Math.floor((Date.now() - pubDate.getTime()) / 86_400_000);
  const ageLabel = formatAge(ageDays);

  return (
    <article
      className={`rounded-xl border bg-card p-4 ${
        !read
          ? "border-red-500 ring-1 ring-red-500/40"
          : favorite
            ? "border-pink-400/50"
            : "border-border"
      }`}
    >
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
            {!read && (
              <span className="rounded bg-accent px-1.5 py-0.5 text-[10px] font-semibold uppercase text-white">
                Nuovo
              </span>
            )}
            <StatusBadge status={post.status} scheduledFor={post.scheduled_for} />
            <TopicBadge topic={post.topic} />
            <span>·</span>
            <span title={pubDate.toLocaleString("it-IT")}>{ageLabel}</span>
          </div>
          <h3 className="mt-1.5 truncate text-base font-medium">
            {post.source_title ?? "(senza titolo)"}
          </h3>
          {post.source_url ? (
            <a
              href={post.source_url}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-0.5 inline-flex items-center gap-1 text-xs text-accent hover:underline"
            >
              <ExternalLinkIcon />
              {safeHost(post.source_url)}
            </a>
          ) : (
            <span className="mt-0.5 inline-block text-xs text-yellow-600">
              ⚠ articolo sorgente senza URL
            </span>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <button
            onClick={toggleFavorite}
            aria-label={favorite ? "Rimuovi dai preferiti" : "Aggiungi ai preferiti"}
            title={favorite ? "Rimuovi dai preferiti" : "Aggiungi ai preferiti"}
            className={`transition-colors ${
              favorite ? "text-pink-500" : "text-muted hover:text-pink-400"
            }`}
          >
            <HeartIcon filled={favorite} />
          </button>
          <button
            onClick={handleToggleExpand}
            className="text-sm text-muted hover:text-foreground"
          >
            {expanded ? "Chiudi" : "Apri"}
          </button>
        </div>
      </header>

      {expanded && (
        <div className="mt-4 flex flex-col gap-4">
          {/* TAB SWITCHER: LinkedIn Visual vs Instagram Carousel */}
          <div className="flex items-center gap-2 border-b border-border pb-2">
            <button
              type="button"
              onClick={() => setMediaTab("linkedin")}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-all ${
                mediaTab === "linkedin"
                  ? "bg-accent/15 text-accent shadow-sm"
                  : "text-muted hover:text-foreground"
              }`}
            >
              <span>💼</span>
              <span>LinkedIn Visual (Header + Meme)</span>
            </button>
            <button
              type="button"
              onClick={() => setMediaTab("instagram")}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-all ${
                mediaTab === "instagram"
                  ? "bg-accent/15 text-accent shadow-sm"
                  : "text-muted hover:text-foreground"
              }`}
            >
              <span>📸</span>
              <span>Instagram Carousel (1080x1350)</span>
              {post.instagram_carousel && (
                <span className="ml-1 rounded-full bg-accent px-1.5 py-0.5 text-[10px] text-white">
                  ✓
                </span>
              )}
            </button>
          </div>

          {/* Visual section rendered according to active media tab */}
          {mediaTab === "linkedin" ? (
            <ImageSection postId={post.id} initial={post.image} />
          ) : (
            <InstagramSection postId={post.id} initial={post.instagram_carousel ?? null} />
          )}

          {/* Sezione Outlinked v2: TL;DR & Analisi Critica */}
          {post.tldr && post.tldr.length > 0 && (
            <div className="rounded-lg border border-border/80 bg-muted/10 p-3.5 text-xs">
              <span className="font-semibold text-accent uppercase tracking-wider text-[10px]">
                ⚡ TL;DR Generato
              </span>
              <ul className="mt-1.5 list-disc list-inside space-y-1 text-slate-300">
                {post.tldr.map((pt, i) => (
                  <li key={i}>{pt}</li>
                ))}
              </ul>
            </div>
          )}

          {post.critical_analysis && (
            <div className="rounded-lg border border-border/80 bg-muted/10 p-3.5 text-xs space-y-2">
              <span className="font-semibold text-accent uppercase tracking-wider text-[10px]">
                🎯 Analisi Critica & Takeaway
              </span>
              <p className="text-slate-300 leading-relaxed line-clamp-4">
                {post.critical_analysis}
              </p>
              {post.takeaway && (
                <p className="font-medium text-slate-200 border-t border-border/60 pt-1.5">
                  <strong>Takeaway:</strong> {post.takeaway}
                </p>
              )}
            </div>
          )}

          {/* Sezione TESTO LinkedIn (uncontrolled per undo nativo) */}
          <div className="space-y-1">
            <span className="text-[11px] font-semibold text-muted uppercase tracking-wider">
              Testo per LinkedIn
            </span>
            <textarea
              ref={textRef}
              defaultValue={post.generated_post ?? ""}
              onChange={onTextInput}
              placeholder={post.status === "pending" ? "Genera il draft per popolare questo campo" : ""}
              rows={8}
              className="w-full resize-y rounded-lg border border-border bg-background p-3 font-mono text-sm"
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="text-xs text-muted">
                {charCount} caratteri{dirty && !justSaved ? " · non salvato" : ""}
              </span>
              <label className="inline-flex items-center gap-1.5 text-xs text-muted cursor-pointer hover:text-foreground select-none">
                <input
                  type="checkbox"
                  checked={skipNewsletter}
                  onChange={(e) => setSkipNewsletter(e.target.checked)}
                  className="rounded border-border text-accent focus:ring-accent"
                />
                <span>Salta invio newsletter</span>
              </label>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={handleDelete}
                disabled={busy !== null}
                className={`rounded-lg border px-3 py-1.5 text-sm transition-colors disabled:opacity-50 ${
                  confirming === "delete"
                    ? "border-red-500 bg-red-500/10 text-red-600"
                    : "border-border text-muted hover:border-red-400 hover:text-red-500"
                }`}
              >
                {busy === "delete" ? "Eliminando…" : confirming === "delete" ? "Conferma elimina" : "Elimina"}
              </button>
              <button
                onClick={handleGenerate}
                disabled={busy !== null}
                className="rounded-lg border border-border px-3 py-1.5 text-sm hover:bg-muted/10 disabled:opacity-50"
              >
                {busy === "generate" ? "Generando…" : post.status === "pending" ? "Genera draft" : "Rigenera"}
              </button>
              <button
                onClick={handleSave}
                disabled={busy !== null || !dirty || charCount === 0}
                className="rounded-lg border border-border px-3 py-1.5 text-sm hover:bg-muted/10 disabled:opacity-50"
              >
                {busy === "save"
                  ? "Salvando…"
                  : justSaved
                    ? "Salvato ✓"
                    : "Salva"}
              </button>
              {/* Bottone Programmazione QStash */}
              {post.status === "scheduled" ? (
                <button
                  type="button"
                  onClick={handleUnschedule}
                  disabled={busy !== null}
                  className="rounded-lg border border-purple-500/50 bg-purple-500/10 px-3 py-1.5 text-xs font-semibold text-purple-700 hover:bg-purple-500/20 dark:text-purple-300 disabled:opacity-50"
                  title="Annulla la programmazione automatica"
                >
                  {busy === "schedule" ? "Annullando…" : "Annulla Programmazione ✕"}
                </button>
              ) : (
                <div className="relative inline-block">
                  <button
                    type="button"
                    onClick={() => setShowSchedulePicker(!showSchedulePicker)}
                    disabled={busy !== null || charCount === 0}
                    className="rounded-lg border border-purple-500/40 bg-purple-500/10 px-3 py-1.5 text-sm font-semibold text-purple-700 hover:bg-purple-500/20 dark:text-purple-300 disabled:opacity-50"
                  >
                    📅 Programma
                  </button>

                  {showSchedulePicker && (
                    <div className="absolute right-0 bottom-full mb-2 z-50 flex flex-col gap-2 rounded-xl border border-border bg-card p-3.5 shadow-2xl w-80 text-foreground">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-foreground">
                          📅 Data e Ora di Lancio:
                        </span>
                        <button
                          type="button"
                          onClick={() => setShowSchedulePicker(false)}
                          className="text-xs text-muted hover:text-foreground"
                        >
                          ✕
                        </button>
                      </div>
                      <p className="text-[11px] text-muted leading-tight">
                        All&apos;orario scelto, QStash pubblicherà automaticamente su LinkedIn (PDF), Instagram, Blog e Newsletter.
                      </p>
                      <input
                        type="datetime-local"
                        value={scheduleTime}
                        onChange={(e) => setScheduleTime(e.target.value)}
                        className="rounded-lg border border-border bg-background px-2.5 py-2 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-purple-500"
                      />
                      <div className="flex items-center justify-between gap-2 mt-1">
                        <button
                          type="button"
                          onClick={() => setShowSchedulePicker(false)}
                          className="flex-1 rounded-lg border border-border py-1.5 text-xs text-muted hover:bg-muted/10"
                        >
                          Annulla
                        </button>
                        <button
                          type="button"
                          onClick={handleSchedule}
                          disabled={busy === "schedule" || !scheduleTime}
                          className="flex-1 rounded-lg bg-gradient-to-r from-purple-600 to-indigo-600 py-1.5 text-xs font-bold text-white hover:opacity-95 shadow-md disabled:opacity-50"
                        >
                          {busy === "schedule" ? "Programmo…" : "Conferma 🚀"}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              <button
                onClick={handlePublish}
                disabled={busy !== null || charCount === 0}
                className={`rounded-lg px-3 py-1.5 text-sm font-medium text-white transition-colors disabled:opacity-50 ${
                  confirming === "publish" ? "bg-amber-600 hover:bg-amber-700" : "bg-accent hover:opacity-90"
                }`}
              >
                {busy === "publish" ? "Pubblicando…" : confirming === "publish" ? "Conferma pubblica" : "Pubblica"}
              </button>
            </div>
          </div>
          {error && <p className="text-xs text-red-500">⚠ {error}</p>}

          <details className="text-xs text-muted">
            <summary className="cursor-pointer">Mostra testo sorgente</summary>
            <pre className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap rounded bg-background p-3">
              {post.source_text}
            </pre>
          </details>
        </div>
      )}
    </article>
  );
}

function StatusBadge({
  status,
  scheduledFor,
}: {
  status: DraftPost["status"];
  scheduledFor?: string | null;
}) {
  const map: Record<DraftPost["status"], string> = {
    pending: "bg-yellow-500/15 text-yellow-700 dark:text-yellow-400",
    draft: "bg-blue-500/15 text-blue-700 dark:text-blue-400",
    scheduled: "bg-purple-500/20 text-purple-700 dark:text-purple-300 border border-purple-500/40 font-bold",
    published: "bg-green-500/15 text-green-700 dark:text-green-400",
    archived: "bg-gray-500/15 text-gray-500",
  };

  if (status === "scheduled" && scheduledFor) {
    const d = new Date(scheduledFor);
    const dateStr = d.toLocaleString("it-IT", {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });
    return (
      <span className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${map.scheduled}`}>
        ⏰ Programmato ({dateStr})
      </span>
    );
  }

  return (
    <span className={`rounded px-1.5 py-0.5 text-[10px] font-medium uppercase ${map[status]}`}>
      {status}
    </span>
  );
}

function HeartIcon({ filled }: { filled: boolean }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill={filled ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.29 1.51 4.04 3 5.5l7 7Z" />
    </svg>
  );
}

function ExternalLinkIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="11"
      height="11"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M15 3h6v6" />
      <path d="M10 14 21 3" />
      <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
    </svg>
  );
}

function safeHost(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

function formatAge(days: number): string {
  if (days <= 0) return "oggi";
  if (days === 1) return "ieri";
  if (days < 7) return `${days} giorni fa`;
  if (days < 30) return `${Math.floor(days / 7)} settimane fa`;
  if (days < 365) return `${Math.floor(days / 30)} mesi fa`;
  return `${Math.floor(days / 365)} anni fa`;
}
