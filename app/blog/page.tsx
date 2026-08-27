import type { Metadata } from "next";
import Link from "next/link";
import { getPublishedMemePosts, topicsOf, estimateReadingTime } from "@/lib/blog";
import { TopicBadge } from "@/components/topic-badge";
import { HighlightedText, stripHighlights } from "@/components/highlighted-text";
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

  const featuredPost = posts[0];
  const archivePosts = posts.slice(1);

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
        <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-foreground leading-tight">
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
        <p className="text-sm sm:text-base text-muted-foreground leading-relaxed max-w-xl mx-auto">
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
        <div className="rounded-2xl border border-dashed border-border p-12 text-center text-sm text-muted">
          Ancora nessun post in questa categoria.
        </div>
      ) : (
        <div className="flex flex-col gap-12">
          {/* Post in Evidenza (Ultima Edizione) */}
          {featuredPost && (
            <section
              aria-label="Edizione in primo piano"
              className="relative overflow-hidden rounded-3xl border border-border bg-card/80 p-5 sm:p-8 lg:p-9 shadow-lg shadow-black/5 dark:shadow-black/20 backdrop-blur-sm transition-all hover:border-accent/40"
            >
              <div className="grid gap-6 lg:grid-cols-12 lg:gap-10 items-center">
                {/* Meme Column (Sinistra - Senza bolla interna, fitta perfettamente) */}
                <div className="lg:col-span-6 flex items-center justify-center">
                  <Link
                    href={`/blog/${featuredPost.id}`}
                    className="group relative flex w-full items-center justify-center overflow-hidden rounded-2xl border border-border/80 bg-card-subtle/50 shadow-md transition-all duration-300 hover:border-accent/50 hover:shadow-xl"
                    title={`Leggi l'edizione: ${stripHighlights(featuredPost.header_title ?? featuredPost.source_title ?? "")}`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={featuredPost.meme_image_url}
                      alt={stripHighlights(featuredPost.header_title ?? featuredPost.source_title ?? "meme")}
                      className="w-full max-h-[360px] sm:max-h-[400px] object-contain rounded-2xl transition-transform duration-500 group-hover:scale-[1.02]"
                    />
                    {featuredPost.meme_template_name && (
                      <span className="absolute bottom-3 right-3 rounded-md bg-background/85 px-2.5 py-1 font-mono text-[11px] text-muted backdrop-blur-md border border-border/60 shadow-sm">
                        {featuredPost.meme_template_name}
                      </span>
                    )}
                  </Link>
                </div>

                {/* Content Column (Destra - Ampio spazio per Titolo, Sottotitolo e CTA) */}
                <div className="lg:col-span-6 flex flex-col justify-center space-y-4 sm:space-y-5">
                  {/* Meta Bar */}
                  <div className="flex flex-wrap items-center gap-2.5 text-xs text-muted">
                    <TopicBadge topic={featuredPost.topic} />
                    <span className="text-border">•</span>
                    <span>
                      {featuredPost.published_at
                        ? new Date(featuredPost.published_at).toLocaleDateString("it-IT", {
                            day: "numeric",
                            month: "long",
                            year: "numeric",
                          })
                        : "Edizione recente"}
                    </span>
                    <span className="text-border">•</span>
                    <span className="font-medium">⏱️ {estimateReadingTime(featuredPost)}</span>
                  </div>

                  {/* Headline Grande e Impattante */}
                  <h2 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight text-foreground leading-[1.2]">
                    <Link
                      href={`/blog/${featuredPost.id}`}
                      className="hover:text-accent transition-colors"
                    >
                      <HighlightedText
                        text={featuredPost.header_title ?? featuredPost.source_title ?? ""}
                        topic={featuredPost.topic}
                      />
                    </Link>
                  </h2>

                  {/* Sottotitolo Editoriale Ampio e Non Tagliato */}
                  {featuredPost.header_subtitle && (
                    <p className="text-base sm:text-lg text-muted-foreground leading-relaxed font-normal">
                      {featuredPost.header_subtitle}
                    </p>
                  )}

                  <div className="text-xs text-muted">
                    Curato da <strong className="text-foreground font-semibold">Pedro Rojo</strong> per Outlinked
                  </div>

                  {/* CTA Actions */}
                  <div className="pt-2 flex flex-wrap items-center gap-3">
                    <Link
                      href={`/blog/${featuredPost.id}`}
                      className="inline-flex items-center gap-2.5 rounded-xl bg-foreground px-6 py-3 text-sm font-semibold text-background shadow-md transition-all hover:bg-foreground/90 hover:shadow-lg active:scale-[0.98]"
                    >
                      <span>Leggi l&apos;analisi completa</span>
                      <span aria-hidden="true">→</span>
                    </Link>
                    {featuredPost.linkedin_post_id && (
                      <a
                        href={`https://www.linkedin.com/feed/update/${featuredPost.linkedin_post_id}/`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card/80 px-4 py-3 text-sm font-medium text-muted hover:text-foreground hover:border-border transition-all"
                      >
                        <span>LinkedIn</span>
                        <span className="text-xs" aria-hidden="true">↗</span>
                      </a>
                    )}
                  </div>
                </div>
              </div>
            </section>
          )}

          {/* Sezione Edizioni Precedenti (Card Preview Pure) */}
          {archivePosts.length > 0 && (
            <section aria-label="Edizioni precedenti" className="space-y-6">
              <div className="flex items-center gap-3 border-b border-border/60 pb-3">
                <h3 className="text-base sm:text-lg font-bold tracking-tight text-foreground">
                  Edizioni Precedenti
                </h3>
                <span className="text-xs text-muted font-mono">
                  ({archivePosts.length})
                </span>
                <span className="h-px flex-1 bg-border/40" />
              </div>

              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {archivePosts.map((p) => {
                  const title = stripHighlights(p.header_title ?? p.source_title ?? "");
                  const readingTime = estimateReadingTime(p);

                  return (
                    <Link
                      key={p.id}
                      href={`/blog/${p.id}`}
                      title={`Leggi il post: ${title || "Dettaglio articolo"}`}
                      className="group flex flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-md dark:shadow-xl transition-all duration-300 hover:-translate-y-1 hover:border-accent hover:shadow-xl hover:shadow-accent/10 active:scale-[0.99]"
                    >
                      {/* Meme Container */}
                      <div className="p-3 pb-0">
                        <div className="flex aspect-square items-center justify-center overflow-hidden rounded-xl bg-card-subtle border border-border/50 p-3">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={p.meme_image_url}
                            alt={title || "meme"}
                            loading="lazy"
                            className="max-h-full w-auto rounded-lg object-contain transition-transform duration-300 group-hover:scale-105"
                          />
                        </div>
                      </div>

                      {/* Card Body: Solo Meta + Titolo */}
                      <div className="flex flex-1 flex-col justify-between gap-3 p-4 pt-3.5">
                        <div className="space-y-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <TopicBadge topic={p.topic} />
                            <span className="text-[11px] font-mono tabular-nums text-muted">
                              ⏱️ {readingTime}
                            </span>
                          </div>
                          <h4 className="line-clamp-2 text-[15px] font-bold leading-snug text-foreground group-hover:text-accent transition-colors">
                            {title || "(senza titolo)"}
                          </h4>
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </section>
          )}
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
          ? "border-border bg-card text-foreground shadow-inner"
          : "border-border/70 bg-card/50 text-muted hover:border-border hover:text-foreground"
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
