import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getBlogPost } from "@/lib/blog";
import { TopicBadge } from "@/components/topic-badge";
import { HighlightedText, stripHighlights } from "@/components/highlighted-text";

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
  const description = (post.generated_post ?? post.header_subtitle ?? "")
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
        ← Tutti i meme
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
          <h1 className="text-2xl font-semibold leading-tight sm:text-3xl">
            <HighlightedText text={post.header_title} />
          </h1>
        )}
        {post.header_subtitle && (
          <p className="text-base text-muted">{post.header_subtitle}</p>
        )}
      </header>

      <div className="overflow-hidden rounded-xl border border-border bg-muted/5 p-4">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={post.meme_image_url}
          alt={stripHighlights(post.header_title ?? post.source_title ?? "meme")}
          className="mx-auto max-h-[70vh] w-auto rounded"
        />
        {post.meme_template_name && (
          <p className="mt-2 text-center text-[11px] text-muted">
            template: {post.meme_template_name}
          </p>
        )}
      </div>

      {post.generated_post && (
        <div className="whitespace-pre-line text-[15px] leading-relaxed">
          {post.generated_post}
        </div>
      )}

      <footer className="flex flex-wrap gap-x-4 gap-y-2 border-t border-border pt-4 text-sm">
        {post.linkedin_post_id && (
          <a
            href={`https://www.linkedin.com/feed/update/${post.linkedin_post_id}/`}
            target="_blank"
            rel="noopener noreferrer"
            className="text-accent hover:underline"
          >
            Vedi su LinkedIn →
          </a>
        )}
        {post.source_url && (
          <a
            href={post.source_url}
            target="_blank"
            rel="noopener noreferrer"
            className="text-muted hover:text-foreground hover:underline"
          >
            Articolo originale →
          </a>
        )}
      </footer>
    </article>
  );
}
