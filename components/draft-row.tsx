"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

interface Post {
  id: string;
  created_at: string;
  status: "pending" | "draft" | "published" | "archived";
  source_title: string | null;
  source_url: string | null;
  source_text: string;
  generated_post: string | null;
}

export function DraftRow({ post }: { post: Post }) {
  const router = useRouter();
  const [expanded, setExpanded] = useState(false);
  const [text, setText] = useState(post.generated_post ?? "");
  const [busy, setBusy] = useState<null | "generate" | "publish">(null);
  const [error, setError] = useState<string | null>(null);

  async function handleGenerate() {
    setBusy("generate");
    setError(null);
    try {
      const res = await fetch(`/api/posts/${post.id}/generate`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "errore");
      setText(data.generated_post);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  }

  async function handlePublish() {
    if (!confirm("Pubblicare su LinkedIn?")) return;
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

  return (
    <article className="rounded-xl border border-border bg-card p-4">
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs text-muted">
            <StatusBadge status={post.status} />
            <span>{new Date(post.created_at).toLocaleString("it-IT")}</span>
          </div>
          <h3 className="mt-1 truncate text-base font-medium">{post.source_title ?? "(no title)"}</h3>
          {post.source_url && (
            <a
              href={post.source_url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs text-accent hover:underline"
            >
              {new URL(post.source_url).hostname}
            </a>
          )}
        </div>
        <button
          onClick={() => setExpanded((v) => !v)}
          className="text-sm text-muted hover:text-foreground"
        >
          {expanded ? "Chiudi" : "Apri"}
        </button>
      </header>

      {expanded && (
        <div className="mt-4 flex flex-col gap-3">
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={post.status === "pending" ? "Genera il draft per popolare questo campo" : ""}
            rows={10}
            className="w-full resize-y rounded-lg border border-border bg-background p-3 text-sm font-mono"
          />
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs text-muted">{text.length} caratteri</span>
            <div className="flex gap-2">
              <button
                onClick={handleGenerate}
                disabled={busy !== null}
                className="rounded-lg border border-border px-3 py-1.5 text-sm hover:bg-muted/10 disabled:opacity-50"
              >
                {busy === "generate" ? "Generando…" : post.status === "pending" ? "Genera draft" : "Rigenera"}
              </button>
              <button
                onClick={handlePublish}
                disabled={busy !== null || text.length === 0}
                className="rounded-lg bg-accent px-3 py-1.5 text-sm font-medium text-white hover:opacity-90 disabled:opacity-50"
              >
                {busy === "publish" ? "Pubblicando…" : "Pubblica"}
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

function StatusBadge({ status }: { status: Post["status"] }) {
  const map: Record<Post["status"], string> = {
    pending: "bg-yellow-500/20 text-yellow-600",
    draft: "bg-blue-500/20 text-blue-600",
    published: "bg-green-500/20 text-green-600",
    archived: "bg-gray-500/20 text-gray-500",
  };
  return (
    <span className={`rounded px-1.5 py-0.5 text-[10px] font-medium uppercase ${map[status]}`}>
      {status}
    </span>
  );
}
