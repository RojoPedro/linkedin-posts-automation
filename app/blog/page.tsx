import type { Metadata } from "next";
import Link from "next/link";
import { getPublishedMemePosts, topicsOf } from "@/lib/blog";
import { TopicBadge } from "@/components/topic-badge";
import { stripHighlights } from "@/components/highlighted-text";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Cultura digitale, in formato meme",
  description:
    "I post pubblicati con il loro meme: tech, AI e dintorni raccontati con un meme.",
};

export default async function BlogIndexPage({
  searchParams,
}: {
  searchParams: Promise<{ topic?: string }>;
}) {
  const { topic } = await searchParams;
  const all = await getPublishedMemePosts();
  const topics = topicsOf(all);
  const posts = topic ? all.filter((p) => p.topic === topic) : all;

  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="text-2xl font-semibold sm:text-3xl">Cultura digitale, in formato meme</h1>
        <p className="mt-1 text-sm text-muted">
          {all.length} post · ogni newsletter ridotta all&apos;osso e a un meme.
        </p>
      </header>

      {topics.length > 0 && (
        <nav className="flex flex-wrap gap-2">
          <FilterChip href="/blog" label="Tutti" active={!topic} />
          {topics.map((t) => (
            <FilterChip
              key={t}
              href={`/blog?topic=${encodeURIComponent(t)}`}
              label={t}
              active={topic === t}
            />
          ))}
        </nav>
      )}

      {posts.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border p-12 text-center text-sm text-muted">
          Ancora nessun meme da mostrare.
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {posts.map((p) => {
            const title = stripHighlights(p.header_title ?? p.source_title ?? "");
            return (
              <Link
                key={p.id}
                href={`/blog/${p.id}`}
                className="group flex flex-col overflow-hidden rounded-xl border border-border bg-card transition hover:border-accent"
              >
                <div className="flex aspect-square items-center justify-center overflow-hidden bg-muted/5 p-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={p.meme_image_url}
                    alt={title || "meme"}
                    loading="lazy"
                    className="max-h-full w-auto object-contain"
                  />
                </div>
                <div className="flex flex-1 flex-col gap-2 p-4">
                  <div className="flex items-center gap-2">
                    <TopicBadge topic={p.topic} />
                    <span className="text-xs text-muted">
                      {p.published_at
                        ? new Date(p.published_at).toLocaleDateString("it-IT")
                        : ""}
                    </span>
                  </div>
                  <h2 className="line-clamp-3 text-sm font-semibold leading-snug group-hover:text-accent">
                    {title || "(senza titolo)"}
                  </h2>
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
  active,
}: {
  href: string;
  label: string;
  active: boolean;
}) {
  return (
    <Link
      href={href}
      className={`rounded-full border px-3 py-1 text-xs transition ${
        active
          ? "border-accent bg-accent/10 text-accent"
          : "border-border text-muted hover:border-accent hover:text-foreground"
      }`}
    >
      {label}
    </Link>
  );
}
