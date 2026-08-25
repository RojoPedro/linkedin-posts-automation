import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getBlogPost } from "@/lib/blog";
import { TopicBadge } from "@/components/topic-badge";
import { HighlightedText, stripHighlights } from "@/components/highlighted-text";
import { TldrCard } from "@/components/tldr-card";
import { CriticalAnalysis } from "@/components/critical-analysis";
import { NativeSponsorCard } from "@/components/native-sponsor-card";
import { PulsePoll } from "@/components/pulse-poll";
import { NewsletterSignup } from "@/components/newsletter-signup";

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

  return (
    <article className="mx-auto flex max-w-2xl flex-col gap-6">
      <Link href="/blog" className="text-xs text-muted hover:text-foreground">
        ← Tutti i post
      </Link>

      <header className="flex flex-col gap-3">
        <div className="flex items-center gap-2">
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

      {/* Livello 2: Analisi Critica & Takeaway */}
      {post.critical_analysis ? (
        <CriticalAnalysis
          analysis={post.critical_analysis}
          takeaway={post.takeaway}
          topic={post.topic}
        />
      ) : post.generated_post ? (
        <div className="whitespace-pre-line text-[15px] leading-relaxed text-slate-300">
          {post.generated_post}
        </div>
      ) : null}

      {/* Native Sponsored Card */}
      <NativeSponsorCard sponsor={post.sponsored_card} topic={post.topic} />

      {/* Interactive Pulse Poll */}
      <PulsePoll
        postId={post.id}
        question={post.poll_question}
        initialOptions={post.poll_options}
        topic={post.topic}
      />

      {/* Box Iscrizione Newsletter */}
      <NewsletterSignup topic={post.topic} />

      {/* Footer link sociali & fonte */}
      <footer className="flex flex-wrap gap-x-4 gap-y-2 border-t border-border/80 pt-4 text-sm">
        {post.linkedin_post_id && (
          <a
            href={`https://www.linkedin.com/feed/update/${post.linkedin_post_id}/`}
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
            target="_blank"
            rel="noopener noreferrer"
            className="text-muted hover:text-foreground hover:underline"
          >
            Fonte originale →
          </a>
        )}
      </footer>
    </article>
  );
}
