"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { TopicBadge } from "@/components/topic-badge";

export interface IdeaPost {
  id: string;
  created_at: string;
  topic: string;
  source_title: string | null;
  source_url: string | null;
  source_text: string;
  source_pub_date: string | null;
  is_read: boolean;
}

export function IdeaRow({ post }: { post: IdeaPost }) {
  const router = useRouter();
  const [busy, setBusy] = useState<null | "create" | "discard">(null);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [read, setRead] = useState(post.is_read);
  const [error, setError] = useState<string | null>(null);

  function markReadOnce() {
    if (read) return;
    setRead(true); // ottimistico: nasconde subito il badge NUOVO
    void fetch(`/api/posts/${post.id}/read`, { method: "POST" }).then(() => router.refresh());
  }

  function handleOpen() {
    setExpanded((v) => !v);
    markReadOnce();
  }

  async function handleCreate() {
    setBusy("create");
    setError(null);
    try {
      const res = await fetch(`/api/posts/${post.id}/generate`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "errore");
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setBusy(null);
    }
  }

  async function handleDiscard() {
    if (!confirmDiscard) {
      setConfirmDiscard(true);
      setTimeout(() => setConfirmDiscard(false), 4000);
      return;
    }
    setBusy("discard");
    setError(null);
    try {
      const res = await fetch(`/api/posts/${post.id}/archive`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "errore");
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setBusy(null);
    }
  }

  const pubDate = post.source_pub_date ? new Date(post.source_pub_date) : new Date(post.created_at);
  const fullText = cleanPreview(post.source_text);
  const preview = fullText.slice(0, 160).trim();

  return (
    <article
      className={`flex flex-col gap-2 rounded-xl border bg-card/70 p-4 backdrop-blur-md transition-colors sm:flex-row sm:items-start sm:justify-between ${
        read ? "border-border/60 hover:border-border" : "border-red-500 ring-1 ring-red-500/40"
      }`}
    >
      <button onClick={handleOpen} className="min-w-0 flex-1 text-left">
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
          {!read && (
            <span className="rounded bg-red-500 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-white">
              Nuovo
            </span>
          )}
          <TopicBadge topic={post.topic} />
          <span title={pubDate.toLocaleString("it-IT")}>{formatAge(pubDate)}</span>
          {post.source_url && (
            <>
              <span>·</span>
              <a
                href={post.source_url}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => e.stopPropagation()}
                className="text-accent hover:underline"
              >
                {safeHost(post.source_url)}
              </a>
            </>
          )}
        </div>
        <h3 className="mt-1 font-medium leading-snug">{post.source_title ?? "(senza titolo)"}</h3>
        <p className={`mt-1 text-sm text-muted ${expanded ? "" : "line-clamp-2"}`}>
          {expanded ? fullText : `${preview}…`}
        </p>
        {error && <p className="mt-1 text-xs text-red-500">⚠ {error}</p>}
      </button>

      <div className="flex shrink-0 gap-2 sm:flex-col">
        <button
          onClick={handleCreate}
          disabled={busy !== null}
          className="rounded-lg bg-accent px-3 py-1.5 text-sm font-medium text-white hover:opacity-90 disabled:opacity-50"
        >
          {busy === "create" ? "Creando…" : "Crea draft →"}
        </button>
        <button
          onClick={handleDiscard}
          disabled={busy !== null}
          className={`rounded-lg border px-3 py-1.5 text-sm transition-colors disabled:opacity-50 ${
            confirmDiscard
              ? "border-red-500 bg-red-500/10 text-red-600"
              : "border-border text-muted hover:border-red-400 hover:text-red-500"
          }`}
        >
          {busy === "discard" ? "Scartando…" : confirmDiscard ? "Conferma" : "Scarta"}
        </button>
      </div>
    </article>
  );
}

function safeHost(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

// Rimuove il rumore tipico dei feed (es. HN: "Article URL: ... Comments URL: ...").
function cleanPreview(text: string): string {
  return text
    .replace(/Article URL:\s*\S+/gi, "")
    .replace(/Comments URL:\s*\S+/gi, "")
    .replace(/https?:\/\/\S+/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function formatAge(date: Date): string {
  const days = Math.floor((Date.now() - date.getTime()) / 86_400_000);
  if (days <= 0) return "oggi";
  if (days === 1) return "ieri";
  if (days < 7) return `${days} giorni fa`;
  if (days < 30) return `${Math.floor(days / 7)} settimane fa`;
  if (days < 365) return `${Math.floor(days / 30)} mesi fa`;
  return `${Math.floor(days / 365)} anni fa`;
}
