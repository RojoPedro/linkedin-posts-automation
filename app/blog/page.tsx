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
      {/* Hero Section Centrata */}
      <header className="flex flex-col items-center text-center space-y-4 pt-2 pb-2">
        {/* Micro-badge */}
        <div className="inline-flex items-center gap-2 rounded-full border border-[#1c79c4]/40 bg-[#1c79c4]/15 px-3.5 py-1 text-xs font-semibold text-[#38bdf8] shadow-sm backdrop-blur-sm">
          <span className="h-1.5 w-1.5 rounded-full bg-[#38bdf8] animate-pulse" />
          <span className="tracking-wide">EDIZIONE QUOTIDIANA</span>
        </div>

        {/* H1 con il marker highlight handcrafted organico sulla parola 'Meme' */}
        <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-white leading-tight">
          Cultura Formato{" "}
          <span className="relative inline-block mx-1">
            <span className="relative z-10 font-serif italic font-bold tracking-tight px-3.5 py-0.5 text-white">
              Meme
            </span>
            <span
              className="absolute inset-0 -rotate-2 rounded-[255px_15px_225px_15px/15px_225px_15px_255px] bg-gradient-to-r from-[#1c79c4] via-[#2563eb] to-[#1d4ed8] shadow-lg shadow-[#1c79c4]/30"
              aria-hidden="true"
            />
          </span>
        </h1>

        {/* Sottotitolo centrato e calibrato */}
        <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-xl mx-auto">
          {all.length} post · La cultura digitale, la finanza e il tech spiegati in pillole critiche con dati reali, zero fuffa e un meme.
        </p>

        {/* Pill Tabs dei Filtri Centrate */}
        <nav className="flex flex-wrap items-center justify-center gap-2 pt-2" aria-label="Filtra per categoria">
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
      </header>

      {posts.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-white/10 p-12 text-center text-sm text-slate-400">
          Ancora nessun post in questa categoria.
        </div>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {posts.map((p) => {
            const title = stripHighlights(p.header_title ?? p.source_title ?? "");
            const accent = topicHex(p.topic);
            const readingTime = estimateReadingTime(p);
            const firstTldr = p.tldr?.[0] || p.header_subtitle;

            return (
              <Link
                key={p.id}
                href={`/blog/${p.id}`}
                title={`Leggi il post: ${title || "Dettaglio articolo"}`}
                className="group flex flex-col overflow-hidden rounded-2xl border border-white/[0.08] bg-gradient-to-b from-[#161D2B]/90 to-[#0F1420]/90 shadow-xl transition-all duration-300 hover:-translate-y-1 hover:border-[#1c79c4]/60 hover:shadow-2xl hover:shadow-[#1c79c4]/10 active:scale-[0.99]"
              >
                {/* Meme Container con angoli morbidi e padding arioso */}
                <div className="p-3 pb-0">
                  <div className="flex aspect-square items-center justify-center overflow-hidden rounded-xl bg-[#090D14] border border-white/[0.04] p-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={p.meme_image_url}
                      alt={title || "meme"}
                      loading="lazy"
                      className="max-h-full w-auto rounded-lg object-contain transition-transform duration-300 group-hover:scale-105"
                    />
                  </div>
                </div>

                {/* Card Body */}
                <div className="flex flex-1 flex-col justify-between gap-3 p-4 pt-3.5">
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <TopicBadge topic={p.topic} />
                      <span className="text-[11px] font-mono tabular-nums text-slate-400">
                        ⏱️ {readingTime}
                      </span>
                    </div>
                    <h2 className="line-clamp-2 text-[15px] font-bold leading-snug text-white group-hover:text-[#38bdf8] transition-colors">
                      {title || "(senza titolo)"}
                    </h2>
                  </div>

                  {firstTldr && (
                    <div className="border-t border-white/[0.06] pt-3 mt-1">
                      <p className="line-clamp-2 text-xs text-slate-300 leading-relaxed flex items-baseline gap-1.5">
                        <span className="font-mono font-bold text-xs shrink-0" style={{ color: accent }}>01.</span>
                        <span>{firstTldr}</span>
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
  const hex = topicKey ? topicHex(topicKey) : "#38bdf8";

  return (
    <Link
      href={href}
      title={`Mostra solo gli articoli della categoria ${label}`}
      className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-1.5 text-xs font-semibold transition-all shadow-sm ${
        active
          ? "border-white/20 bg-white/10 text-white shadow-inner"
          : "border-white/10 bg-white/[0.03] text-slate-400 hover:border-white/25 hover:text-white"
      }`}
      style={active ? { borderColor: `${hex}80`, color: hex, backgroundColor: `${hex}18` } : {}}
    >
      {topicKey && (
        <span
          className="h-1.5 w-1.5 rounded-full"
          style={{ backgroundColor: hex }}
        />
      )}
      <span>{label}</span>
    </Link>
  );
}
