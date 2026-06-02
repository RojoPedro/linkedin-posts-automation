"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";

export interface DraftPost {
  id: string;
  created_at: string;
  status: "pending" | "draft" | "published" | "archived";
  topic: string;
  source_title: string | null;
  source_url: string | null;
  source_text: string;
  source_pub_date: string | null;
  generated_post: string | null;
  has_image: boolean;
}

type BusyAction = "generate" | "publish" | "delete" | "save" | "image" | null;
type ConfirmAction = "publish" | "delete" | null;

export function DraftRow({ post }: { post: DraftPost }) {
  const router = useRouter();
  const [expanded, setExpanded] = useState(false);
  const [text, setText] = useState(post.generated_post ?? "");
  const [savedText, setSavedText] = useState(post.generated_post ?? "");
  const [busy, setBusy] = useState<BusyAction>(null);
  const [confirming, setConfirming] = useState<ConfirmAction>(null);
  const [justSaved, setJustSaved] = useState(false);
  const [imageVersion, setImageVersion] = useState(0);
  const [hasImage, setHasImage] = useState(post.has_image);
  const [error, setError] = useState<string | null>(null);

  const isDirty = text !== savedText;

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
      setText(data.generated_post);
      setSavedText(data.generated_post);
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
      const res = await fetch(`/api/posts/${post.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "errore");
      setSavedText(text);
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
        body: JSON.stringify({ text }),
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

  async function handleGenerateImage() {
    setBusy("image");
    setError(null);
    try {
      const res = await fetch(`/api/posts/${post.id}/image`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "errore");
      setHasImage(true);
      setImageVersion((v) => v + 1);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  }

  async function handleDeleteImage() {
    setBusy("image");
    setError(null);
    try {
      const res = await fetch(`/api/posts/${post.id}/image`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "errore");
      setHasImage(false);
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
    <article className="rounded-xl border border-border bg-card p-4">
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
            <StatusBadge status={post.status} />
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
        <button
          onClick={() => setExpanded((v) => !v)}
          className="shrink-0 text-sm text-muted hover:text-foreground"
        >
          {expanded ? "Chiudi" : "Apri"}
        </button>
      </header>

      {expanded && (
        <div className="mt-4 flex flex-col gap-3">
          {hasImage && (
            <div className="flex flex-col gap-2 rounded-lg border border-border bg-background p-3">
              <div className="flex items-center justify-between text-xs text-muted">
                <span>Immagine allegata (verra' pubblicata con il post)</span>
                <button
                  onClick={handleDeleteImage}
                  disabled={busy !== null}
                  className="text-muted hover:text-red-500 disabled:opacity-50"
                >
                  Rimuovi
                </button>
              </div>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`/api/posts/${post.id}/image/preview?v=${imageVersion}`}
                alt="Anteprima immagine generata"
                className="mx-auto max-h-80 w-auto rounded border border-border"
              />
            </div>
          )}
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={post.status === "pending" ? "Genera il draft per popolare questo campo" : ""}
            rows={10}
            className="w-full resize-y rounded-lg border border-border bg-background p-3 font-mono text-sm"
          />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-muted">
              {text.length} caratteri{isDirty && !justSaved ? " · non salvato" : ""}
            </span>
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
                onClick={handleGenerateImage}
                disabled={busy !== null}
                className="rounded-lg border border-border px-3 py-1.5 text-sm hover:bg-muted/10 disabled:opacity-50"
              >
                {busy === "image"
                  ? "Generando img…"
                  : hasImage
                    ? "Rigenera img"
                    : "Genera img"}
              </button>
              <button
                onClick={handleSave}
                disabled={busy !== null || !isDirty || text.length === 0}
                className="rounded-lg border border-border px-3 py-1.5 text-sm hover:bg-muted/10 disabled:opacity-50"
              >
                {busy === "save"
                  ? "Salvando…"
                  : justSaved
                    ? "Salvato ✓"
                    : "Salva"}
              </button>
              <button
                onClick={handlePublish}
                disabled={busy !== null || text.length === 0}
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

function StatusBadge({ status }: { status: DraftPost["status"] }) {
  const map: Record<DraftPost["status"], string> = {
    pending: "bg-yellow-500/15 text-yellow-700 dark:text-yellow-400",
    draft: "bg-blue-500/15 text-blue-700 dark:text-blue-400",
    published: "bg-green-500/15 text-green-700 dark:text-green-400",
    archived: "bg-gray-500/15 text-gray-500",
  };
  return (
    <span className={`rounded px-1.5 py-0.5 text-[10px] font-medium uppercase ${map[status]}`}>
      {status}
    </span>
  );
}

function TopicBadge({ topic }: { topic: string }) {
  return (
    <span className="rounded border border-border px-1.5 py-0.5 text-[10px] font-medium uppercase text-muted">
      {topic}
    </span>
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
