"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

export interface ImageData {
  header_title: string | null;
  header_subtitle: string | null;
  meme_template_id: string | null;
  meme_template_name: string | null;
  meme_box_texts: string[] | null;
  meme_image_url: string | null;
}

interface TemplateOption {
  id: string;
  name: string;
  box_count: number;
}

export function ImageSection({ postId, initial }: { postId: string; initial: ImageData }) {
  const router = useRouter();
  const [data, setData] = useState<ImageData>(initial);
  const [busy, setBusy] = useState<null | "generate" | "save" | "delete" | "template">(null);
  const [error, setError] = useState<string | null>(null);
  const [memeVersion, setMemeVersion] = useState(0);
  const [memeTexts, setMemeTexts] = useState<string[]>(initial.meme_box_texts ?? []);
  const [headerTitle, setHeaderTitle] = useState(initial.header_title ?? "");
  const [headerSubtitle, setHeaderSubtitle] = useState(initial.header_subtitle ?? "");
  const [templates, setTemplates] = useState<TemplateOption[] | null>(null);
  const [showTemplateDropdown, setShowTemplateDropdown] = useState(false);

  // Sincronizza state con data esterno quando data cambia (es. dopo regenerate)
  useEffect(() => {
    setMemeTexts(data.meme_box_texts ?? []);
    setHeaderTitle(data.header_title ?? "");
    setHeaderSubtitle(data.header_subtitle ?? "");
  }, [data]);

  const hasContent =
    data.header_title && data.header_subtitle && data.meme_image_url;
  const memeDirty =
    JSON.stringify(memeTexts) !== JSON.stringify(data.meme_box_texts ?? []);
  const headerDirty =
    headerTitle !== (data.header_title ?? "") ||
    headerSubtitle !== (data.header_subtitle ?? "");
  const isDirty = memeDirty || headerDirty;

  async function handleGenerateAll() {
    setBusy("generate");
    setError(null);
    try {
      const res = await fetch(`/api/posts/${postId}/image`, { method: "POST" });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error ?? "errore");
      const newData: ImageData = {
        header_title: j.header.title,
        header_subtitle: j.header.subtitle,
        meme_template_id: j.meme.template_id,
        meme_template_name: j.meme.template_name,
        meme_box_texts: j.meme.box_texts,
        meme_image_url: j.meme.url,
      };
      setData(newData);
      setMemeVersion((v) => v + 1);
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
      const body: Record<string, unknown> = {};
      if (headerDirty) {
        body.header_title = headerTitle;
        body.header_subtitle = headerSubtitle;
      }
      if (memeDirty) {
        body.meme_box_texts = memeTexts;
      }
      const res = await fetch(`/api/posts/${postId}/image`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error ?? "errore");
      // PATCH ritorna il nuovo meme_image_url se rerenderizzato.
      // Aggiorno data con tutto cosi' la preview si aggiorna automaticamente.
      setData({
        ...data,
        header_title: headerTitle,
        header_subtitle: headerSubtitle,
        meme_box_texts: memeTexts,
        meme_image_url: j.meme_image_url ?? data.meme_image_url,
      });
      setMemeVersion((v) => v + 1);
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
      const res = await fetch(`/api/posts/${postId}/image`, { method: "DELETE" });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error ?? "errore");
      setData({
        header_title: null,
        header_subtitle: null,
        meme_template_id: null,
        meme_template_name: null,
        meme_box_texts: null,
        meme_image_url: null,
      });
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  }

  async function loadTemplates() {
    if (templates) return;
    try {
      const res = await fetch("/api/imgflip/templates");
      const j = await res.json();
      if (!res.ok) throw new Error(j.error ?? "errore");
      setTemplates(j.templates);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  async function handleChangeTemplate(newId: string) {
    if (!templates) return;
    const t = templates.find((x) => x.id === newId);
    if (!t) return;
    setBusy("template");
    setError(null);
    try {
      // Resize the texts array to match box_count
      const newTexts = Array(t.box_count)
        .fill("")
        .map((_, i) => memeTexts[i] ?? "");
      const res = await fetch(`/api/posts/${postId}/image`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          meme_template_id: newId,
          meme_box_texts: newTexts,
        }),
      });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error ?? "errore");
      // Refetch state via router
      router.refresh();
      // Optimistically update local
      setData({
        ...data,
        meme_template_id: t.id,
        meme_template_name: t.name,
        meme_box_texts: newTexts,
      });
      setMemeTexts(newTexts);
      setMemeVersion((v) => v + 1);
      setShowTemplateDropdown(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  }

  if (!hasContent) {
    return (
      <div className="rounded-lg border border-dashed border-border bg-card p-6 text-center">
        <p className="text-sm text-muted">
          Nessun visual generato per questo draft.
        </p>
        <button
          onClick={handleGenerateAll}
          disabled={busy !== null}
          className="mt-3 rounded-lg border border-border px-4 py-1.5 text-sm hover:bg-muted/10 disabled:opacity-50"
        >
          {busy === "generate" ? "Generando…" : "Genera immagine + meme"}
        </button>
        {error && <p className="mt-3 text-xs text-red-500">⚠ {error}</p>}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="grid gap-4 md:grid-cols-2">
        {/* LEFT: Header preview + editor */}
        <div className="flex flex-col gap-2 rounded-lg border border-border bg-card p-3">
          <div className="text-xs font-medium uppercase tracking-wide text-muted">
            Titolone
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={`/api/posts/${postId}/image/preview?part=header&v=${memeVersion}`}
            alt="Anteprima titolone"
            className="rounded border border-border"
          />
          <label className="flex flex-col gap-1 text-xs">
            <span className="text-muted">Titolo (usa [[parola]] per evidenziare)</span>
            <textarea
              value={headerTitle}
              onChange={(e) => setHeaderTitle(e.target.value)}
              rows={2}
              className="resize-y rounded-md border border-border bg-background px-2 py-1.5 text-sm"
            />
          </label>
          <label className="flex flex-col gap-1 text-xs">
            <span className="text-muted">Sottotitolo</span>
            <input
              value={headerSubtitle}
              onChange={(e) => setHeaderSubtitle(e.target.value)}
              className="rounded-md border border-border bg-background px-2 py-1.5 text-sm"
            />
          </label>
        </div>

        {/* RIGHT: Meme preview + editor */}
        <div className="flex flex-col gap-2 rounded-lg border border-border bg-card p-3">
          <div className="flex items-center justify-between">
            <div className="text-xs font-medium uppercase tracking-wide text-muted">
              Meme
            </div>
            <button
              onClick={() => {
                setShowTemplateDropdown((v) => !v);
                if (!showTemplateDropdown) loadTemplates();
              }}
              disabled={busy !== null}
              className="text-xs text-accent hover:underline disabled:opacity-50"
            >
              {data.meme_template_name ?? "?"} · cambia
            </button>
          </div>
          {showTemplateDropdown && (
            <div className="max-h-48 overflow-auto rounded border border-border bg-background p-2">
              {!templates ? (
                <p className="text-xs text-muted">Caricando…</p>
              ) : (
                <div className="flex flex-col gap-1">
                  {templates.map((t) => (
                    <button
                      key={t.id}
                      onClick={() => handleChangeTemplate(t.id)}
                      disabled={busy !== null}
                      className={`flex items-center justify-between rounded px-2 py-1 text-left text-xs hover:bg-muted/10 disabled:opacity-50 ${
                        t.id === data.meme_template_id ? "bg-accent/10 font-medium" : ""
                      }`}
                    >
                      <span>{t.name}</span>
                      <span className="text-muted">{t.box_count} box</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
          {data.meme_image_url && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={data.meme_image_url}
              alt="Anteprima meme"
              className="mx-auto max-h-64 w-auto rounded border border-border"
            />
          )}
          <div className="flex flex-col gap-2">
            {memeTexts.map((t, i) => (
              <label key={i} className="flex flex-col gap-1 text-xs">
                <span className="text-muted">Box {i + 1}</span>
                <input
                  value={t}
                  onChange={(e) => {
                    const copy = [...memeTexts];
                    copy[i] = e.target.value;
                    setMemeTexts(copy);
                  }}
                  className="rounded-md border border-border bg-background px-2 py-1.5 text-sm"
                />
              </label>
            ))}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-xs text-muted">
          {isDirty ? "modifiche non salvate" : "tutto salvato"}
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={handleDelete}
            disabled={busy !== null}
            className="rounded-lg border border-border px-3 py-1.5 text-xs text-muted hover:bg-muted/10 disabled:opacity-50"
          >
            {busy === "delete" ? "Rimuovendo…" : "Rimuovi visual"}
          </button>
          <button
            onClick={handleGenerateAll}
            disabled={busy !== null}
            className="rounded-lg border border-border px-3 py-1.5 text-xs hover:bg-muted/10 disabled:opacity-50"
          >
            {busy === "generate" ? "Rigenerando…" : "Rigenera tutto"}
          </button>
          <button
            onClick={handleSave}
            disabled={busy !== null || !isDirty}
            className="rounded-lg bg-accent px-3 py-1.5 text-xs font-medium text-white hover:opacity-90 disabled:opacity-50"
          >
            {busy === "save" ? "Salvando…" : "Salva visual"}
          </button>
        </div>
      </div>
      {error && <p className="text-xs text-red-500">⚠ {error}</p>}
    </div>
  );
}
