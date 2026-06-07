import { createServiceClient } from "@/lib/supabase/server";

/**
 * Dati pubblici di un post per il blog.
 *
 * IMPORTANTE: questo e' l'unico punto da cui il blog pubblico legge i post.
 * Espone SOLO colonne safe (testo generato da noi, meme, topic, data, link).
 * NON espone `source_text` (contenuto grezzo della newsletter, potenzialmente
 * coperto da copyright) ne' lo stato/i draft non pubblicati.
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
};

// Whitelist esplicita delle colonne pubbliche (no source_text, no flag interni).
const PUBLIC_COLUMNS =
  "id, generated_post, header_title, header_subtitle, meme_image_url, meme_template_name, topic, source_title, source_url, linkedin_post_id, published_at";

/**
 * Tutti i post pubblicati che hanno un meme, dal piu' recente.
 * Solo questi compaiono nel blog pubblico.
 */
export async function getPublishedMemePosts(): Promise<BlogPost[]> {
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
}

/**
 * Singolo post per la pagina di dettaglio. Restituisce null se il post non
 * esiste, non e' pubblicato o non ha un meme (cosi' la pagina fa notFound()).
 */
export async function getBlogPost(id: string): Promise<BlogPost | null> {
  const supabase = createServiceClient();
  const { data } = await supabase
    .from("posts")
    .select(PUBLIC_COLUMNS)
    .eq("id", id)
    .eq("status", "published")
    .not("meme_image_url", "is", null)
    .maybeSingle();
  return (data as unknown as BlogPost | null) ?? null;
}

/** Lista ordinata dei topic presenti tra i post con meme (per i filtri). */
export function topicsOf(posts: BlogPost[]): string[] {
  return Array.from(new Set(posts.map((p) => p.topic))).sort((a, b) =>
    a.localeCompare(b),
  );
}
