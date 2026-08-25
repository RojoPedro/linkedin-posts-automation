import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getBlogPost, getRelatedPosts, estimateReadingTime } from "@/lib/blog";
import { TopicBadge } from "@/components/topic-badge";
import { HighlightedText, stripHighlights } from "@/components/highlighted-text";
import { TldrCard } from "@/components/tldr-card";
import { CriticalAnalysis } from "@/components/critical-analysis";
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

      <article className="mx-auto flex max-w-2xl flex-col gap-6">
        <Link href="/blog" title="Torna all'indice con tutti i post" className="text-xs text-muted hover:text-foreground">
          ← Tutti i post
        </Link>

        <header className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <TopicBadge topic={post.topic} />
            <span className="text-xs text-muted">
              {post.published_at
                ? new Date(post.published_at).toLocaleDateString("it-IT", {
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                  })
                : ""}
            </span>
            <span className="text-muted-foreground/40">•</span>
            <span className="text-xs text-muted font-medium">⏱️ {readingTime}</span>
          </div>

          {post.header_title && (
            <h1 className="text-2xl font-semibold leading-tight sm:text-3xl text-foreground">
              <HighlightedText text={post.header_title} topic={post.topic} />
            </h1>
          )}
          {post.header_subtitle && (
            <p className="text-base text-muted">{post.header_subtitle}</p>
          )}
        </header>

        {/* Featured Meme Card */}
        <div className="overflow-hidden rounded-xl border border-border/80 bg-[#161c28]/90 p-4 shadow-lg">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={post.meme_image_url}
            alt={stripHighlights(post.header_title ?? post.source_title ?? "meme")}
            className="mx-auto max-h-[70vh] w-auto rounded object-contain"
          />
          {post.meme_template_name && (
            <p className="mt-2.5 text-center text-[11px] text-muted-foreground font-mono">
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
          <div className="whitespace-pre-line text-[15px] leading-relaxed text-slate-300">
            {post.generated_post}
          </div>
        ) : null}

        {/* Quick Share Action Bar */}
        <ShareBar
          title={post.header_title ?? post.source_title ?? "Outlinked"}
          topic={post.topic}
        />

        {/* Interactive Pulse Poll */}
        <PulsePoll
          postId={post.id}
          question={post.poll_question}
          initialOptions={post.poll_options}
          topic={post.topic}
        />

        {/* Box Iscrizione Newsletter */}
        <NewsletterSignup topic={post.topic} />

        {/* Sezione Post Correlati */}
        <RelatedPosts posts={related} topic={post.topic} />

        {/* Footer link sociali & fonte */}
        <footer className="flex flex-wrap gap-x-4 gap-y-2 border-t border-border/80 pt-4 text-sm">
          {post.linkedin_post_id && (
            <a
              href={`https://www.linkedin.com/feed/update/${post.linkedin_post_id}/`}
              title="Apri e partecipa alla discussione ufficiale su LinkedIn"
              target="_blank"
              rel="noopener noreferrer"
              className="text-accent hover:underline font-medium"
            >
              Vedi discussione su LinkedIn →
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
        </footer>
      </article>
    </>
  );
}
