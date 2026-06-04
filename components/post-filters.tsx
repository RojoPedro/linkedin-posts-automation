"use client";

export type AgeFilter = "all" | "fresh" | "week" | "older";
export type SortBy = "latest" | "oldest" | "article_date" | "title";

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

interface AgeableSortable {
  created_at: string;
  source_pub_date: string | null;
  source_title?: string | null;
}

/** Restituisce true se il post passa il filtro eta'. */
export function applyAgeFilter(
  age: AgeFilter,
  sourcePubDate: string | null,
  createdAt: string,
): boolean {
  if (age === "all") return true;
  const ref = sourcePubDate ?? createdAt;
  const ageDays = (Date.now() - new Date(ref).getTime()) / 86_400_000;
  if (age === "fresh") return ageDays <= 2;
  if (age === "week") return ageDays > 2 && ageDays <= 7;
  if (age === "older") return ageDays > 7;
  return true;
}

/** Ordina (non muta l'input). */
export function sortPosts<T extends AgeableSortable>(posts: T[], sortBy: SortBy): T[] {
  return posts.slice().sort((a, b) => {
    switch (sortBy) {
      case "latest":
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      case "oldest":
        return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
      case "article_date": {
        const at = new Date(a.source_pub_date ?? a.created_at).getTime();
        const bt = new Date(b.source_pub_date ?? b.created_at).getTime();
        return bt - at;
      }
      case "title":
        return (a.source_title ?? "").localeCompare(b.source_title ?? "", "it");
    }
  });
}

export function PostFilterBar({
  topics,
  topic,
  setTopic,
  age,
  setAge,
  sortBy,
  setSortBy,
  query,
  setQuery,
  activeFilters,
  onReset,
  countLabel,
}: {
  topics: string[];
  topic: string;
  setTopic: (v: string) => void;
  age: AgeFilter;
  setAge: (v: AgeFilter) => void;
  sortBy: SortBy;
  setSortBy: (v: SortBy) => void;
  query: string;
  setQuery: (v: string) => void;
  activeFilters: number;
  onReset: () => void;
  countLabel: string;
}) {
  return (
    <div className="rounded-xl border border-border bg-card p-3 sm:p-4">
      <div className="grid grid-cols-2 gap-3 sm:flex sm:flex-wrap sm:items-end">
        <Select label="Argomento" value={topic} onChange={setTopic}>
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
            placeholder="es. AI, kubernetes, mostra…"
            className="rounded-lg border border-border bg-background px-3 py-1.5 text-sm outline-none focus:border-accent"
          />
        </label>

        {activeFilters > 0 && (
          <button
            onClick={onReset}
            className="col-span-2 rounded-lg border border-border px-3 py-1.5 text-xs text-muted hover:bg-muted/10 sm:col-span-1 sm:ml-auto"
          >
            Resetta ({activeFilters})
          </button>
        )}
      </div>
      <div className="mt-3 text-xs text-muted">{countLabel}</div>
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
