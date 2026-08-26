import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getBlogPost, getRelatedPosts, estimateReadingTime } from "@/lib/blog";
import { TopicBadge } from "@/components/topic-badge";
import { HighlightedText, stripHighlights } from "@/components/highlighted-text";
import { TldrCard } from "@/components/tldr-card";
import { CriticalAnalysis } from "@/components/critical-analysis";
import { LegacyPostContent } from "@/components/legacy-post-content";
import { PulsePoll } from "@/components/pulse-poll";
import { NewsletterSignup } from "@/components/newsletter-signup";
import { ReadingProgressBar } from "@/components/reading-progress-bar";
import { ShareBar } from "@/components/share-bar";
import { RelatedPosts } from "@/components/related-posts";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const post = await getBlogPost(id);
  if (!post) return { title: "Post non trovato — Outlinked" };

  const title = stripHighlights(post.header_title ?? post.source_title ?? "Outlinked");
  const description = (post.tldr?.[0] ?? post.generated_post ?? post.header_subtitle ?? "")
    .replace(/\s+/g, " ")
    .slice(0, 160);
  const images = [post.meme_image_url];

  return {
    title: `${title} — Outlinked`,
    description,
    openGraph: { title, description, images, type: "article" },
    twitter: { card: "summary_large_image", title, description, images },
  };
}

export default async function BlogPostPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const post = await getBlogPost(id);
  if (!post) notFound();

  const related = await getRelatedPosts(post.id, post.topic, 2);
  const readingTime = estimateReadingTime(post);

  return (
    <>
      <ReadingProgressBar topic={post.topic} />

      <article className="mx-auto flex max-w-2xl flex-col space-y-6 sm:space-y-8">
        {/* Breadcrumb & Navigation */}
        <div>
          <Link
            href="/blog"
            title="Torna all'indice con tutti i post"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted transition hover:text-foreground"
          >
            ← Torna a tutti i post
          </Link>
        </div>

        {/* Header Articolo */}
        <header className="space-y-3.5 border-b border-border pb-6">
          <div className="flex flex-wrap items-center gap-2.5 text-xs text-muted">
            <TopicBadge topic={post.topic} />
            <span className="text-border">•</span>
            <span>
              {post.published_at
                ? new Date(post.published_at).toLocaleDateString("it-IT", {
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                  })
                : "Edizione recente"}
            </span>
            <span className="text-border">•</span>
            <span className="font-medium">⏱️ {readingTime}</span>
          </div>

          {post.header_title && (
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight text-foreground leading-[1.25]">
              <HighlightedText text={post.header_title} topic={post.topic} />
            </h1>
          )}

          {post.header_subtitle && (
            <p className="text-base sm:text-lg text-muted-foreground leading-relaxed font-normal">
              {post.header_subtitle}
            </p>
          )}

          <div className="flex items-center gap-2 pt-1 text-xs text-muted">
            <span>Curato da <strong>Pedro Rojo</strong> per Outlinked</span>
          </div>
        </header>

        {/* Featured Meme Card - Calibrato e bilanciato */}
        <div className="overflow-hidden rounded-2xl border border-border bg-card p-3 sm:p-4 shadow-sm">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={post.meme_image_url}
            alt={stripHighlights(post.header_title ?? post.source_title ?? "meme")}
            className="mx-auto max-h-[440px] w-auto rounded-xl object-contain shadow-sm"
          />
          {post.meme_template_name && (
            <p className="mt-2.5 text-center text-[11px] text-muted font-mono">
              template: {post.meme_template_name}
            </p>
          )}
        </div>

        {/* Livello 1: TL;DR in 30 Secondi */}
        {post.tldr && post.tldr.length > 0 && (
          <TldrCard tldr={post.tldr} topic={post.topic} />
        )}

        {/* Livello 2: Analisi Critica con Sponsor Integrato a Metà Testo & Takeaway */}
        {post.critical_analysis ? (
          <CriticalAnalysis
            analysis={post.critical_analysis}
            takeaway={post.takeaway}
            topic={post.topic}
            sponsor={post.sponsored_card}
          />
        ) : post.generated_post ? (
          <LegacyPostContent
            rawText={post.generated_post}
            topic={post.topic}
            sponsor={post.sponsored_card}
          />
        ) : null}

        {/* Hub Interattivo: Condivisione, Sondaggio e Newsletter */}
        <div className="space-y-6 pt-6 border-t border-border">
          <ShareBar
            title={post.header_title ?? post.source_title ?? "Outlinked"}
            topic={post.topic}
          />

          <PulsePoll
            postId={post.id}
            question={post.poll_question}
            initialOptions={post.poll_options}
            topic={post.topic}
          />

          <NewsletterSignup topic={post.topic} />
        </div>

        {/* Sezione Post Correlati */}
        <RelatedPosts posts={related} topic={post.topic} />

        {/* Footer link sociali & fonte */}
        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4 text-xs text-muted">
          <div className="flex flex-wrap gap-4">
            {post.linkedin_post_id && (
              <a
                href={`https://www.linkedin.com/feed/update/${post.linkedin_post_id}/`}
                title="Apri e partecipa alla discussione ufficiale su LinkedIn"
                target="_blank"
                rel="noopener noreferrer"
                className="text-accent hover:underline font-semibold"
              >
                Discussione su LinkedIn →
              </a>
            )}
            {post.source_url && (
              <a
                href={post.source_url}
                title="Apri l'articolo originale della fonte esterna"
                target="_blank"
                rel="noopener noreferrer"
                className="text-muted hover:text-foreground hover:underline"
              >
                Fonte originale →
              </a>
            )}
          </div>
          <span className="text-[11px] text-muted">Outlinked Daily Digest</span>
        </footer>
      </article>
    </>
  );
}
