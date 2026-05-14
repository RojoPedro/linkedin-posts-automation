"use client";

import { useMemo, useState } from "react";
import { DraftRow, type DraftPost } from "@/components/draft-row";

type StatusFilter = "all" | "pending" | "draft";
type AgeFilter = "all" | "fresh" | "week" | "older";
type SortBy = "latest" | "oldest" | "article_date" | "title";

const AGE_LABELS: Record<AgeFilter, string> = {
  all: "Qualsiasi",
  fresh: "Ultime 48h",
  week: "Ultima settimana",
  older: "Oltre una settimana",
};

const SORT_LABELS: Record<SortBy, string> = {
  latest: "Piu' recenti",
  oldest: "Piu' vecchi",
  article_date: "Data articolo",
  title: "Titolo A-Z",
};

export function DraftsList({ posts }: { posts: DraftPost[] }) {
  const [status, setStatus] = useState<StatusFilter>("all");
  const [topic, setTopic] = useState<string>("all");
  const [age, setAge] = useState<AgeFilter>("all");
  const [sortBy, setSortBy] = useState<SortBy>("latest");
  const [query, setQuery] = useState("");

  const topics = useMemo(() => {
    const s = new Set(posts.map((p) => p.topic));
    return Array.from(s).sort();
  }, [posts]);

  const filtered = useMemo(() => {
    const now = Date.now();
    const q = query.trim().toLowerCase();
    const filteredPosts = posts.filter((p) => {
      if (status !== "all" && p.status !== status) return false;
      if (topic !== "all" && p.topic !== topic) return false;
      if (q) {
        const haystack = `${p.source_title ?? ""} ${p.source_text}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      if (age !== "all") {
        const ref = p.source_pub_date ?? p.created_at;
        const ageMs = now - new Date(ref).getTime();
        const ageDays = ageMs / 86_400_000;
        if (age === "fresh" && ageDays > 2) return false;
        if (age === "week" && (ageDays > 7 || ageDays <= 2)) return false;
        if (age === "older" && ageDays <= 7) return false;
      }
      return true;
    });

    return filteredPosts.slice().sort((a, b) => {
      switch (sortBy) {
        case "latest":
          return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
        case "oldest":
          return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
        case "article_date": {
          const aTime = new Date(a.source_pub_date ?? a.created_at).getTime();
          const bTime = new Date(b.source_pub_date ?? b.created_at).getTime();
          return bTime - aTime;
        }
        case "title":
          return (a.source_title ?? "").localeCompare(b.source_title ?? "", "it");
      }
    });
  }, [posts, status, topic, age, query, sortBy]);

  // sortBy non conta come "filtro attivo" — e' una preference di ordinamento
  const activeFilters =
    (status !== "all" ? 1 : 0) +
    (topic !== "all" ? 1 : 0) +
    (age !== "all" ? 1 : 0) +
    (query ? 1 : 0);

  return (
    <div className="flex flex-col gap-4">
      <div className="rounded-xl border border-border bg-card p-3 sm:p-4">
        <div className="grid grid-cols-2 gap-3 sm:flex sm:flex-wrap sm:items-end">
          <Select label="Status" value={status} onChange={(v) => setStatus(v as StatusFilter)}>
            <option value="all">Tutti</option>
            <option value="pending">Pending</option>
            <option value="draft">Draft</option>
          </Select>

          <Select label="Argomento" value={topic} onChange={(v) => setTopic(v)}>
            <option value="all">Tutti</option>
            {topics.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </Select>

          <Select label="Eta&apos; articolo" value={age} onChange={(v) => setAge(v as AgeFilter)}>
            {Object.entries(AGE_LABELS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </Select>

          <Select label="Ordina per" value={sortBy} onChange={(v) => setSortBy(v as SortBy)}>
            {Object.entries(SORT_LABELS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </Select>

          <label className="col-span-2 flex flex-col gap-1 text-xs sm:min-w-[220px] sm:flex-1">
            <span className="text-muted">Cerca nel titolo / testo</span>
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="es. AI, payments, kubernetes…"
              className="rounded-lg border border-border bg-background px-3 py-1.5 text-sm outline-none focus:border-accent"
            />
          </label>

          {activeFilters > 0 && (
            <button
              onClick={() => {
                setStatus("all");
                setTopic("all");
                setAge("all");
                setQuery("");
              }}
              className="col-span-2 rounded-lg border border-border px-3 py-1.5 text-xs text-muted hover:bg-muted/10 sm:col-span-1 sm:ml-auto"
            >
              Resetta ({activeFilters})
            </button>
          )}
        </div>
        <div className="mt-3 text-xs text-muted">
          {filtered.length} di {posts.length} draft
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border p-12 text-center text-sm text-muted">
          Nessun draft corrisponde ai filtri attivi.
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {filtered.map((p) => (
            <DraftRow key={p.id} post={p} />
          ))}
        </div>
      )}
    </div>
  );
}

function Select({
  label,
  value,
  onChange,
  children,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  children: React.ReactNode;
}) {
  return (
    <label className="flex flex-col gap-1 text-xs">
      <span className="text-muted">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="rounded-lg border border-border bg-background px-3 py-1.5 text-sm outline-none focus:border-accent"
      >
        {children}
      </select>
    </label>
  );
}
