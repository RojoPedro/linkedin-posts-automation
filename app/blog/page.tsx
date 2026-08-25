import type { Metadata } from "next";
import Link from "next/link";
import { getPublishedMemePosts, topicsOf, estimateReadingTime } from "@/lib/blog";
import { TopicBadge } from "@/components/topic-badge";
import { stripHighlights } from "@/components/highlighted-text";
import { topicLabel, topicHex } from "@/lib/topic-colors";
import { NewsletterSignup } from "@/components/newsletter-signup";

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
    <div className="flex flex-col gap-10">
      <header className="space-y-3 pt-2 text-center sm:text-left">
        <div className="inline-flex items-center gap-1.5 rounded-full border border-[#1c79c4]/30 bg-[#1c79c4]/15 px-3 py-1 text-xs font-semibold text-[#38bdf8] shadow-sm backdrop-blur-sm">
          <span>✦</span>
          <span>OUTLINKED DAILY DIGEST</span>
        </div>
        <h1 className="text-3xl font-extrabold sm:text-4xl tracking-tight text-foreground">
          Cultura Formato Meme
        </h1>
        <p className="text-sm sm:text-base text-muted-foreground leading-relaxed max-w-2xl">
          {all.length} post · La cultura digitale, la finanza e il tech spiegati in formato meme: pillole critiche, dati reali e sintesi in 30 secondi.
        </p>
      </header>

      {/* Navigazione Filtri Categorie */}
      <nav className="flex flex-wrap gap-2.5" aria-label="Filtra per categoria">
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
        <div className="rounded-2xl border border-dashed border-border/80 p-12 text-center text-sm text-muted-foreground">
          Ancora nessun post in questa categoria.
        </div>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {posts.map((p) => {
            const title = stripHighlights(p.header_title ?? p.source_title ?? "");
            const accent = topicHex(p.topic);
            const readingTime = estimateReadingTime(p);
            return (
              <Link
                key={p.id}
                href={`/blog/${p.id}`}
                title={`Leggi il post: ${title || "Dettaglio articolo"}`}
                className="group flex flex-col overflow-hidden rounded-2xl border border-white/[0.08] bg-gradient-to-b from-[#161D2B]/95 to-[#0F1420]/95 shadow-xl transition-all duration-200 hover:-translate-y-1 hover:border-[#1c79c4]/50 hover:shadow-2xl"
              >
                <div className="flex aspect-square items-center justify-center overflow-hidden bg-black/40 p-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={p.meme_image_url}
                    alt={title || "meme"}
                    loading="lazy"
                    className="max-h-full w-auto rounded-lg object-contain transition-transform duration-300 group-hover:scale-105"
                  />
                </div>
                <div className="flex flex-1 flex-col justify-between gap-3 p-5">
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <TopicBadge topic={p.topic} />
                      <span className="text-[11px] font-mono text-muted-foreground">
                        ⏱️ {readingTime}
                      </span>
                    </div>
                    <h2 className="line-clamp-2 text-base font-bold leading-snug text-foreground group-hover:text-[#38bdf8] transition-colors">
                      {title || "(senza titolo)"}
                    </h2>
                  </div>

                  {p.tldr && p.tldr.length > 0 && (
                    <div className="border-t border-white/[0.06] pt-3">
                      <p className="line-clamp-2 text-xs text-slate-300 leading-relaxed">
                        <span className="font-mono font-bold mr-1.5 text-xs" style={{ color: accent }}>01.</span>
                        {p.tldr[0]}
                      </p>
                    </div>
                  )}
                </div>
              </Link>
            );
          })}
        </div>
      )}

      {/* Newsletter Signup Box in fondo al blog */}
      <NewsletterSignup />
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
  const accent = topicKey ? topicHex(topicKey) : "#38bdf8";

  return (
    <Link
      href={href}
      title={`Mostra solo gli articoli della categoria ${label}`}
      className={`rounded-full border px-4 py-1.5 text-xs font-semibold transition shadow-sm ${
        active
          ? "border-white/20 bg-white/10 text-white shadow-inner"
          : "border-white/10 bg-white/[0.03] text-muted-foreground hover:border-white/25 hover:text-white"
      }`}
      style={active && accent ? { borderColor: `${accent}80`, color: accent, backgroundColor: `${accent}18` } : {}}
    >
      {label}
    </Link>
  );
}
