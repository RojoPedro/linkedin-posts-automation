"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { TopicBadge } from "@/components/topic-badge";

export interface HistoryPost {
  id: string;
  published_at: string | null;
  source_title: string | null;
  topic: string;
  linkedin_post_id: string | null;
}

type Notice = { kind: "info" | "warn"; text: string } | null;

export function HistoryList({
  posts,
  authed,
}: {
  posts: HistoryPost[];
  authed: boolean;
}) {
  const [notice, setNotice] = useState<Notice>(null);

  return (
    <div className="flex flex-col gap-3">
      {notice && (
        <div
          className={`flex items-start justify-between gap-3 rounded-lg border px-3 py-2 text-sm ${
            notice.kind === "warn"
              ? "border-yellow-500/40 bg-yellow-500/10 text-yellow-700 dark:text-yellow-400"
              : "border-green-500/40 bg-green-500/10 text-green-700 dark:text-green-400"
          }`}
        >
          <span>{notice.text}</span>
          <button
            onClick={() => setNotice(null)}
            aria-label="Chiudi"
            className="shrink-0 opacity-70 hover:opacity-100"
          >
            ✕
          </button>
        </div>
      )}

      {posts.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border p-12 text-center text-sm text-muted">
          Nessun post ancora pubblicato.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border">
          <table className="w-full text-sm">
            <thead className="bg-muted/5 text-left text-xs uppercase tracking-wide text-muted">
              <tr>
                <th className="px-4 py-2">Data</th>
                <th className="px-4 py-2">Titolo</th>
                <th className="px-4 py-2">Argomento</th>
                <th className="px-4 py-2"></th>
                {authed && <th className="px-4 py-2"></th>}
              </tr>
            </thead>
            <tbody>
              {posts.map((p) => (
                <HistoryRow key={p.id} post={p} authed={authed} onNotice={setNotice} />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function HistoryRow({
  post,
  authed,
  onNotice,
}: {
  post: HistoryPost;
  authed: boolean;
  onNotice: (n: Notice) => void;
}) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);

  // Auto-revert della conferma dopo 4s senza secondo click.
  useEffect(() => {
    if (!confirming) return;
    const t = setTimeout(() => setConfirming(false), 4000);
    return () => clearTimeout(t);
  }, [confirming]);

  async function handleDelete() {
    if (!confirming) {
      setConfirming(true);
      return;
    }
    setConfirming(false);
    setBusy(true);
    const title = post.source_title ?? "post";
    try {
      const res = await fetch(`/api/posts/${post.id}/purge`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "errore");

      if (data.linkedin === "failed") {
        onNotice({
          kind: "warn",
          text: `"${title}" rimosso dal database, ma la cancellazione da LinkedIn è fallita${
            data.linkedinError ? ` (${data.linkedinError})` : ""
          }. Rimuovilo manualmente da LinkedIn.`,
        });
      } else if (data.linkedin === "deleted") {
        onNotice({ kind: "info", text: `"${title}" eliminato da LinkedIn e dal database.` });
      } else {
        onNotice({ kind: "info", text: `"${title}" eliminato dal database.` });
      }
      router.refresh();
    } catch (e) {
      onNotice({ kind: "warn", text: e instanceof Error ? e.message : String(e) });
      setBusy(false);
    }
  }

  return (
    <tr className="border-t border-border">
      <td className="px-4 py-2 text-muted">
        {post.published_at ? new Date(post.published_at).toLocaleDateString("it-IT") : "—"}
      </td>
      <td className="px-4 py-2">{post.source_title ?? "(senza titolo)"}</td>
      <td className="px-4 py-2">
        <TopicBadge topic={post.topic} />
      </td>
      <td className="px-4 py-2 text-right">
        {post.linkedin_post_id && (
          <a
            href={`https://www.linkedin.com/feed/update/${post.linkedin_post_id}/`}
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs text-accent hover:underline"
          >
            Apri →
          </a>
        )}
      </td>
      {authed && (
        <td className="px-4 py-2 text-right">
          <button
            onClick={handleDelete}
            disabled={busy}
            aria-label={confirming ? "Conferma elimina" : "Elimina"}
            title={confirming ? "Conferma elimina" : "Elimina"}
            className={`inline-flex items-center justify-center rounded-lg border p-1.5 transition-colors disabled:opacity-50 ${
              confirming
                ? "border-red-500 bg-red-500/10 text-red-600"
                : "border-border text-muted hover:border-red-400 hover:text-red-500"
            }`}
          >
            {busy ? (
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
            ) : (
              <TrashIcon />
            )}
          </button>
        </td>
      )}
    </tr>
  );
}

function TrashIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M3 6h18" />
      <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />
      <path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
      <line x1="10" x2="10" y1="11" y2="17" />
      <line x1="14" x2="14" y1="11" y2="17" />
    </svg>
  );
}
