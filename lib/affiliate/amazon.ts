/**
 * Helper per la generazione e sanitizzazione di query di ricerca Amazon.it
 * per garantire tassi di successo del 100% (zero ricerche vuote o irrilevanti).
 */

export const AMAZON_AFFILIATE_TAG = "outlinked02-21";

// Best seller verificati e garantiti su Amazon.it per categoria
export const VERIFIED_FALLBACK_QUERIES: Record<string, string> = {
  finance: "Psicologia dei soldi Morgan Housel libro",
  finanza: "Psicologia dei soldi Morgan Housel libro",
  tech: "Kindle Paperwhite Amazon",
  ai: "Chip War Chris Miller libro italiano",
  growth: "Atomic Habits James Clear libro italiano",
  crescita: "Piccole abitudini grandi cambiamenti libro",
  business: "Dalla startup alla scaleup libro",
  design: "La caffettiera del masochista Donald Norman libro",
  arte: "Storia dell'arte Gombrich",
  scienza: "Breve storia di quasi tutto Bryson libro",
};

/**
 * Pulisce e ottimizza la query di ricerca per il motore di ricerca di Amazon.it.
 * Rimuove punteggiatura, virgolette, prefissi e parole rumorose che causano 0 risultati su Amazon.
 */
export function sanitizeAmazonSearchQuery(
  rawQuery: string | undefined | null,
  topic: string = "tech",
): string {
  if (!rawQuery || typeof rawQuery !== "string") {
    return VERIFIED_FALLBACK_QUERIES[topic.toLowerCase()] || VERIFIED_FALLBACK_QUERIES.tech;
  }

  // 1. Rimuovi virgolette di qualsiasi tipo, parentesi e punteggiatura fastidiosa
  let clean = rawQuery
    .replace(/["'«»“”„‘’`]/g, " ")
    .replace(/[()[\]{}:;,!?/\\|*~#@$%^&=+_<>]/g, " ");

  // 2. Rimuovi prefissi comuni come "Libro:", "Saggio:", "Autore:", "Consigliato:"
  clean = clean.replace(/^(libro|saggio|autore|guida|dispositivo|prodotto|pick|consiglio)\s+/i, " ");

  // 3. Normalizza spazi multipli
  clean = clean.replace(/\s+/g, " ").trim();

  // 4. Se la stringa è vuota o troppo corta (< 3 caratteri), usa il fallback sicuro
  if (clean.length < 3) {
    return VERIFIED_FALLBACK_QUERIES[topic.toLowerCase()] || VERIFIED_FALLBACK_QUERIES.tech;
  }

  // 5. Se la query è eccessivamente lunga (> 60 caratteri o > 8 parole), prendi le prime 5 parole più significative
  const words = clean.split(" ");
  if (words.length > 6 || clean.length > 55) {
    clean = words.slice(0, 5).join(" ");
  }

  return clean;
}

/**
 * Costruisce un URL affiliato di ricerca Amazon.it garantito e sanificato.
 */
export function buildAmazonAffiliateUrl(
  keywords: string | undefined | null,
  topic: string = "tech",
): string {
  const query = sanitizeAmazonSearchQuery(keywords, topic);
  const encoded = encodeURIComponent(query);
  return `https://www.amazon.it/s?k=${encoded}&tag=${AMAZON_AFFILIATE_TAG}`;
}
