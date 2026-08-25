import Link from "next/link";
import type { BlogPost } from "@/lib/blog";
import { TopicBadge } from "@/components/topic-badge";
import { HighlightedText } from "@/components/highlighted-text";

interface RelatedPostsProps {
  posts: BlogPost[];
  topic: string;
}

export function RelatedPosts({ posts, topic }: RelatedPostsProps) {
  if (!posts || posts.length === 0) return null;

  return (
    <section className="space-y-4 pt-4 border-t border-border/80">
      <div className="flex items-center justify-between">
        <h3 className="text-base font-semibold tracking-tight text-foreground sm:text-lg">
          Continua a leggere su #{topic}
        </h3>
        <Link href={`/blog?topic=${encodeURIComponent(topic)}`} title={`Vedi tutti gli articoli del topic ${topic}`} className="text-xs text-accent hover:underline">
          Tutti i post #{topic} →
        </Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {posts.map((p) => {
          const title = p.header_title ?? p.source_title ?? "Outlinked Post";
          return (
            <Link
              key={p.id}
              href={`/blog/${p.id}`}
              title={`Leggi il post correlato: ${p.header_title ?? p.source_title ?? "Post"}`}
              className="group flex flex-col justify-between overflow-hidden rounded-xl border border-border/80 bg-[#161c28]/70 p-4 transition duration-150 hover:-translate-y-0.5 hover:border-accent hover:shadow-lg"
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <TopicBadge topic={p.topic} />
                  <span className="text-[11px] text-muted-foreground font-mono">
                    {p.published_at
                      ? new Date(p.published_at).toLocaleDateString("it-IT", {
                          day: "numeric",
                          month: "short",
                        })
                      : ""}
                  </span>
                </div>

                <h4 className="text-sm font-medium leading-snug text-foreground group-hover:text-accent transition">
                  <HighlightedText text={title} topic={p.topic} />
                </h4>
              </div>

              {p.meme_image_url && (
                <div className="mt-3 overflow-hidden rounded-lg border border-border/60 bg-black/40">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={p.meme_image_url}
                    alt={title}
                    className="h-28 w-full object-cover opacity-90 transition group-hover:opacity-100 group-hover:scale-105"
                    loading="lazy"
                  />
                </div>
              )}
            </Link>
          );
        })}
      </div>
    </section>
  );
}
