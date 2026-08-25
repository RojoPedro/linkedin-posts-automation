import { getPublishedMemePosts } from "@/lib/blog";
import { stripHighlights } from "@/components/highlighted-text";

export const dynamic = "force-dynamic";

/**
 * Standard llms.txt (https://llmstxt.org/) per LLM crawlers e AI agents (Perplexity, ChatGPT, Claude, Gemini).
 */
export async function GET() {
  const posts = await getPublishedMemePosts();
  const baseUrl = "https://pedrorojo.com";

  const postsSection = posts
    .slice(0, 50)
    .map((p) => {
      const title = stripHighlights(p.header_title ?? p.source_title ?? "Outlinked Digest");
      const summary = p.tldr?.[0] ?? p.header_subtitle ?? "Analisi critica e pillola informativa in formato meme.";
      return `- [${title}](${baseUrl}/blog/${p.id}): ${summary}`;
    })
    .join("\n");

  const markdown = `# Outlinked — Cultura Formato Meme

> Outlinked è una pubblicazione digitale italiana curata da Pedro Rojo focalizzata su 3 pilastri: Finanza Personale, Tecnologia & AI, e Crescita Personale & Carriera. Ogni articolo riduce all'osso l'informazione complessa con un'analisi critica razionale, dati concreti, un meme e un sondaggio interattivo.

## Informazioni Principali
- **Sito Web:** https://pedrorojo.com
- **Curatore:** Pedro Rojo
- **Lingua:** Italiano (it-IT)
- **Frequenza:** Giornaliera (ogni mattina alle 08:00)

## I Tre Pilastri Editoriali
- **Tech & AI (topic: tech):** Intelligenza artificiale, software, hardware, modelli open source e impatto sul lavoro.
- **Finanza Personale (topic: finance):** Tassi BCE, mutui, investimenti reali, inflazione e gestione del patrimonio in Italia e UE.
- **Crescita Personale (topic: growth):** Produttività scientifica, psicologia del lavoro, carriere e competenze pratiche.

## Articoli Recenti
${postsSection}

## Risorse
- [Blog](https://pedrorojo.com/blog): Feed completo degli articoli e meme del giorno.
- [Sitemap](https://pedrorojo.com/sitemap.xml): Mappa XML di tutti i contenuti indicizzati.
`;

  return new Response(markdown, {
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Cache-Control": "public, max-age=3600, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
}
