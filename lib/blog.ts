import { createServiceClient } from "@/lib/supabase/server";
import type { PollOption, SponsoredCard } from "@/lib/types/database";

/**
 * Dati pubblici di un post per il blog Outlinked.
 */
export type BlogPost = {
  id: string;
  generated_post: string | null;
  header_title: string | null;
  header_subtitle: string | null;
  meme_image_url: string;
  meme_template_name: string | null;
  topic: string;
  source_title: string | null;
  source_url: string | null;
  linkedin_post_id: string | null;
  published_at: string | null;
  // Outlinked v2
  tldr: string[] | null;
  critical_analysis: string | null;
  takeaway: string | null;
  poll_question: string | null;
  poll_options: PollOption[] | null;
  sponsored_card: SponsoredCard | null;
};

import { unstable_cache } from "next/cache";

// Whitelist delle colonne pubbliche
const PUBLIC_COLUMNS =
  "id, generated_post, header_title, header_subtitle, meme_image_url, meme_template_name, topic, source_title, source_url, linkedin_post_id, published_at, tldr, critical_analysis, takeaway, poll_question, poll_options, sponsored_card";

/**
 * Tutti i post pubblicati che hanno un meme, dal più recente.
 * Memorizzati nella cache server (Next.js Data Cache) per 1 ora:
 * ZERO query a Supabase durante ricerche, filtri o visite ripetute!
 */
export const getPublishedMemePosts = unstable_cache(
  async (): Promise<BlogPost[]> => {
    const supabase = createServiceClient();
    const { data, error } = await supabase
      .from("posts")
      .select(PUBLIC_COLUMNS)
      .eq("status", "published")
      .not("meme_image_url", "is", null)
      .order("published_at", { ascending: false })
      .limit(200);
    if (error) throw error;
    return (data ?? []) as unknown as BlogPost[];
  },
  ["published_meme_posts"],
  { revalidate: 3600, tags: ["published_posts"] }
);

/**
 * Singolo post per la pagina di dettaglio (cache 1h).
 */
export const getBlogPost = unstable_cache(
  async (id: string): Promise<BlogPost | null> => {
    const supabase = createServiceClient();
    const { data } = await supabase
      .from("posts")
      .select(PUBLIC_COLUMNS)
      .eq("id", id)
      .eq("status", "published")
      .not("meme_image_url", "is", null)
      .maybeSingle();
    return (data as unknown as BlogPost | null) ?? null;
  },
  ["blog_post_by_id"],
  { revalidate: 3600, tags: ["published_posts"] }
);

/** Lista ordinata dei topic presenti tra i post con meme (per i filtri). */
export function topicsOf(posts: BlogPost[]): string[] {
  return Array.from(new Set(posts.map((p) => p.topic))).sort((a, b) =>
    a.localeCompare(b),
  );
}

/**
 * Recupera fino a N post correlati della stessa categoria (escludendo il post corrente).
 */
export async function getRelatedPosts(
  currentId: string,
  topic: string,
  limit: number = 2,
): Promise<BlogPost[]> {
  const supabase = createServiceClient();
  const { data } = await supabase
    .from("posts")
    .select(PUBLIC_COLUMNS)
    .eq("status", "published")
    .eq("topic", topic)
    .neq("id", currentId)
    .not("meme_image_url", "is", null)
    .order("published_at", { ascending: false })
    .limit(limit);

  return (data ?? []) as unknown as BlogPost[];
}

/**
 * Stima il tempo di lettura in minuti (~200 parole/minuto per italiano).
 */
export function estimateReadingTime(post: BlogPost): string {
  const tldrWords = (post.tldr ?? []).join(" ");
  const content = `${post.header_title ?? ""} ${post.header_subtitle ?? ""} ${tldrWords} ${post.critical_analysis ?? post.generated_post ?? ""} ${post.takeaway ?? ""}`;
  const wordCount = content.trim().split(/\s+/).filter(Boolean).length;
  const minutes = Math.max(1, Math.round(wordCount / 180));
  return `${minutes} min di lettura`;
}

