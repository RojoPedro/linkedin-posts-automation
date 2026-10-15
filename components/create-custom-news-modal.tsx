"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function CreateCustomNewsModal() {
  const [open, setOpen] = useState(false);
  const [url, setUrl] = useState("");
  const [topic, setTopic] = useState<"tech" | "finance" | "growth">("tech");
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  const handleOpen = () => {
    setOpen(true);
    setError(null);
  };

  const handleClose = () => {
    if (loading) return;
    setOpen(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!url || loading) return;

    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/posts/custom", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          url,
          topic,
          custom_notes: notes.trim() || undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Errore durante la generazione");
      }

      setOpen(false);
      setUrl("");
      setNotes("");
      router.push(`/drafts?id=${data.id}`);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Si è verificato un errore");
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleOpen}
        title="Crea una nuova bozza a partire da qualsiasi link web"
        className="inline-flex items-center gap-1.5 rounded-lg border border-[#1c79c4]/50 bg-[#1c79c4]/15 px-3 py-1.5 text-xs font-semibold text-[#38bdf8] shadow-sm transition hover:bg-[#1c79c4]/25 hover:border-[#1c79c4] active:scale-[0.98]"
      >
        <span>⚡</span>
        <span>Crea da Link</span>
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div
            className="w-full max-w-lg overflow-hidden rounded-2xl border border-white/10 bg-[#131923] p-6 shadow-2xl animate-in fade-in zoom-in-95 duration-150"
            role="dialog"
            aria-modal="true"
          >
            <div className="flex items-center justify-between border-b border-white/[0.08] pb-4">
              <div>
                <h3 className="text-base font-semibold text-white sm:text-lg">
                  ⚡ Crea News da Link
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  L&apos;AI estrarrà l&apos;articolo e genererà meme, analisi critica, TL;DR e sondaggio.
                </p>
              </div>
              <button
                type="button"
                onClick={handleClose}
                disabled={loading}
                className="text-slate-400 hover:text-white text-lg disabled:opacity-50"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  URL dell&apos;articolo o notizia
                </label>
                <input
                  type="url"
                  required
                  placeholder="https://theverge.com/... o https://ilsole24ore.com/..."
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  disabled={loading}
                  className="w-full rounded-lg border border-white/10 bg-black/40 px-3.5 py-2.5 text-xs sm:text-sm text-white placeholder:text-slate-500 focus:border-[#38bdf8] focus:outline-none focus:ring-1 focus:ring-[#38bdf8]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Pilastro Editoriale
                </label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setTopic("tech")}
                    disabled={loading}
                    className={`rounded-lg border p-2.5 text-xs font-medium text-center transition ${
                      topic === "tech"
                        ? "border-[#3b82f6] bg-[#3b82f6]/20 text-[#60a5fa] ring-1 ring-[#3b82f6]"
                        : "border-white/10 bg-white/[0.03] text-slate-400 hover:border-white/20"
                    }`}
                  >
                    🔵 Tech & AI
                  </button>
                  <button
                    type="button"
                    onClick={() => setTopic("finance")}
                    disabled={loading}
                    className={`rounded-lg border p-2.5 text-xs font-medium text-center transition ${
                      topic === "finance"
                        ? "border-[#10b981] bg-[#10b981]/20 text-[#34d399] ring-1 ring-[#10b981]"
                        : "border-white/10 bg-white/[0.03] text-slate-400 hover:border-white/20"
                    }`}
                  >
                    🟢 Finanza
                  </button>
                  <button
                    type="button"
                    onClick={() => setTopic("growth")}
                    disabled={loading}
                    className={`rounded-lg border p-2.5 text-xs font-medium text-center transition ${
                      topic === "growth"
                        ? "border-[#a855f7] bg-[#a855f7]/20 text-[#c084fc] ring-1 ring-[#a855f7]"
                        : "border-white/10 bg-white/[0.03] text-slate-400 hover:border-white/20"
                    }`}
                  >
                    🟣 Crescita
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Note o angolazione desiderata (opzionale)
                </label>
                <input
                  type="text"
                  placeholder="Es: focalizzati sul risparmio per gli utenti, oppure tono ironico"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  disabled={loading}
                  className="w-full rounded-lg border border-white/10 bg-black/40 px-3.5 py-2 text-xs text-white placeholder:text-slate-500 focus:border-[#38bdf8] focus:outline-none"
                />
              </div>

              {error && (
                <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-300">
                  {error}
                </div>
              )}

              {loading && (
                <div className="rounded-lg border border-[#1c79c4]/30 bg-[#1c79c4]/10 p-3.5 text-center text-xs text-[#38bdf8] font-medium flex items-center justify-center gap-2">
                  <span className="animate-spin">🌀</span>
                  <span>Estrazione articolo, generazione meme e analisi in corso (richiede ~6s)...</span>
                </div>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={handleClose}
                  disabled={loading}
                  className="rounded-lg border border-white/10 px-4 py-2 text-xs font-medium text-slate-400 hover:bg-white/[0.04] disabled:opacity-50"
                >
                  Annulla
                </button>
                <button
                  type="submit"
                  disabled={loading || !url}
                  className="rounded-lg bg-[#1c79c4] px-5 py-2 text-xs font-semibold text-white shadow-md transition hover:bg-[#1565a0] disabled:opacity-50 active:scale-[0.98]"
                >
                  {loading ? "Generazione..." : "✨ Genera Post Completo"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
