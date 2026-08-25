import type { Metadata } from "next";
import Link from "next/link";
import { getPublishedMemePosts, topicsOf } from "@/lib/blog";
import { TopicBadge } from "@/components/topic-badge";
import { stripHighlights } from "@/components/highlighted-text";
import { topicLabel, topicHex } from "@/lib/topic-colors";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Outlinked — Cultura Formato Meme",
  description:
    "La cultura digitale, la finanza e il tech raccontati ogni giorno in formato meme: pillole critiche, dati reali e sintesi in 30 secondi curati da Pedro Rojo.",
};

export default async function BlogIndexPage({
  searchParams,
}: {
  searchParams: Promise<{ topic?: string }>;
}) {
  const { topic } = await searchParams;
  const all = await getPublishedMemePosts();
  const topics = topicsOf(all);
  const posts = topic ? all.filter((p) => p.topic.toLowerCase() === topic.toLowerCase()) : all;

  return (
    <div className="flex flex-col gap-8">
      <header className="space-y-2">
        <h1 className="text-2xl font-bold sm:text-3xl tracking-tight text-foreground">
          Cultura Formato Meme
        </h1>
        <p className="text-sm text-muted-foreground leading-relaxed">
          {all.length} post · La cultura digitale, la finanza e il tech spiegati in formato meme: pillole critiche, dati reali e sintesi in 30 secondi.
        </p>
      </header>

      {/* Navigazione Filtri Categorie */}
      <nav className="flex flex-wrap gap-2" aria-label="Filtra per categoria">
        <FilterChip href="/blog" label="Tutti" active={!topic} />
        {topics.map((t) => (
          <FilterChip
            key={t}
            href={`/blog?topic=${encodeURIComponent(t)}`}
            label={topicLabel(t)}
            topicKey={t}
            active={topic?.toLowerCase() === t.toLowerCase()}
          />
        ))}
      </nav>

      {posts.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border/80 p-12 text-center text-sm text-muted-foreground">
          Ancora nessun post in questa categoria.
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {posts.map((p) => {
            const title = stripHighlights(p.header_title ?? p.source_title ?? "");
            const accent = topicHex(p.topic);
            return (
              <Link
                key={p.id}
                href={`/blog/${p.id}`}
                title={`Leggi il post: ${title || "Dettaglio articolo"}`}
                className="group flex flex-col overflow-hidden rounded-xl border border-border/80 bg-[#161c28]/80 transition-all duration-200 hover:-translate-y-1 hover:border-slate-500 hover:shadow-xl"
              >
                <div className="flex aspect-square items-center justify-center overflow-hidden bg-black/30 p-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={p.meme_image_url}
                    alt={title || "meme"}
                    loading="lazy"
                    className="max-h-full w-auto object-contain transition-transform duration-300 group-hover:scale-105"
                  />
                </div>
                <div className="flex flex-1 flex-col justify-between gap-3 p-4">
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <TopicBadge topic={p.topic} />
                      <span className="text-[11px] text-muted-foreground">
                        {p.published_at
                          ? new Date(p.published_at).toLocaleDateString("it-IT")
                          : ""}
                      </span>
                    </div>
                    <h2 className="line-clamp-2 text-sm font-semibold leading-snug text-foreground group-hover:text-accent">
                      {title || "(senza titolo)"}
                    </h2>
                  </div>

                  {p.tldr && p.tldr.length > 0 && (
                    <p className="line-clamp-2 text-xs text-muted-foreground leading-relaxed">
                      {p.tldr[0]}
                    </p>
                  )}
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}

function FilterChip({
  href,
  label,
  topicKey,
  active,
}: {
  href: string;
  label: string;
  topicKey?: string;
  active: boolean;
}) {
  const accent = topicKey ? topicHex(topicKey) : undefined;

  return (
    <Link
      href={href}
      title={`Mostra solo gli articoli della categoria ${label}`}
      className={`rounded-full border px-3.5 py-1 text-xs font-medium transition ${
        active
          ? "border-accent bg-accent/15 text-accent shadow-sm"
          : "border-border/80 text-muted-foreground hover:border-slate-500 hover:text-foreground"
      }`}
      style={active && accent ? { borderColor: accent, color: accent, backgroundColor: `${accent}15` } : {}}
    >
      {label}
    </Link>
  );
}
