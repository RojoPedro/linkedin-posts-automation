import { extract } from "@extractus/article-extractor";

/**
 * Scarica e estrae il contenuto testuale reale di un articolo dal suo URL.
 * Necessario perche' per molte fonti (es. link da Hacker News) il source_text
 * del feed e' solo metadata ("Article URL: ... Points: ... Comments: ..."),
 * non il corpo dell'articolo -> l'LLM genererebbe solo dal titolo.
 *
 * Ritorna null se l'estrazione fallisce (paywall, blocco IP, contenuto troppo
 * corto): il chiamante fa fallback al source_text del feed.
 */
export async function fetchArticleText(url: string): Promise<string | null> {
  try {
    const article = await extract(
      url,
      {},
      {
        // UA realistico + timeout: alcuni siti bloccano fetch "bot".
        headers: {
          "user-agent":
            "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15",
        },
        signal: AbortSignal.timeout(15_000),
      },
    );
    if (!article?.content) return null;

    const text = stripHtml(article.content);
    // Troppo corto = probabilmente estrazione fallita / boilerplate.
    return text.length >= 300 ? text : null;
  } catch {
    return null;
  }
}

function stripHtml(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}
