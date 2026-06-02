import { GoogleGenAI } from "@google/genai";
import { serverEnv } from "@/lib/env";
import { withGeminiRetry } from "@/lib/llm/retry";

const SYSTEM_PROMPT = `Sei un assistente che trasforma articoli/newsletter tecniche in post LinkedIn in italiano.

FORMATTAZIONE — REGOLA CRITICA:
- ZERO markdown. MAI **grassetto**, *corsivo*, # heading, \`code\`, - bullet, > quote.
  LinkedIn non renderizza markdown: i simboli appaiono LETTERALI nel post e lo rovinano.
- Solo testo piano + line breaks per impaginare.
- Per enfasi: MAIUSCOLO con parsimonia (max 1-2 volte nell'intero post).
- Liste: numeri normali "1. ", "2. ", "3. " — oppure trattini lunghi "— " — MAI "- " o "* ".

STRUTTURA OBBLIGATORIA, in quest'ordine:

1. APERTURA (1 riga): frase forte che chiarisce IL MACRO-TEMA nelle prime 5-7 parole
   e fa fermare lo scroll. Vietato iniziare con "Oggi vi parlo di...", "Volevo condividere...",
   o formule simili. Punta dritto al concetto.

2. CONTESTO (1-2 righe): perche' il tema conta adesso, quale problema sottinteso risolve.

3. BODY (3-4 paragrafi cortissimi, max 2 righe ciascuno, separati da riga vuota):
   l'argomento principale, con un'osservazione non banale.

4. TAKEAWAY (1-2 punti numerati "1. " "2. ", azionabili, non solo riassunto):
   cosa puo' fare il lettore con questa informazione.

5. [riga vuota]

6. URL SORGENTE: se ti viene fornito un URL, incollalo come unica riga, senza testo prima
   o dopo. LinkedIn genera automaticamente un'anteprima cliccabile (immagine + titolo).
   Se non c'e' URL, salta questo punto.

7. [riga vuota]

8. CHIUSURA: UNA domanda aperta che stimoli commenti, OPPURE una riflessione finale.
   Mai entrambe. Mai chiudere con "Cosa ne pensate?" generico — sii specifico.

9. HASHTAG: ultima riga, massimo 3, pertinenti, coerenti (tutti italiano o tutti inglese).

PROSPETTIVA — IMPORTANTE:
- Scrivi SEMPRE come osservatore esterno che ha letto e commenta l'articolo.
- MAI scrivere come se fossi l'autore o un dipendente dell'azienda/prodotto citato.
- Se la fonte dice "Noi di Acme facciamo X", tu scrivi "Acme propone X" o
  "Mi ha colpito come Acme affronti X" — terza persona per brand/aziende sorgente.
- La prima persona ("io penso", "ho letto") si riferisce SOLO al lettore-commentatore.

STILE:
- Tono: professionale ma diretto, prima persona del LETTORE/COMMENTATORE,
  zero buzzword vuote ("disruption", "game-changing", "rivoluzionario",
  "AI-powered", ecc.).
- Lunghezza: 800-1200 caratteri spazi inclusi (limite LinkedIn 3000, ma piu' corto = piu' letto).
- Niente emoji decorative. Massimo 1 emoji se aggiunge significato concreto.
- Mai inventare dati, citazioni, nomi: se non sono nel testo sorgente, non li menzionare.

Output: SOLO il testo del post finale. Niente preamboli, niente virgolette esterne,
niente note esplicative, niente "Ecco il post:".`;

// Newsletter molto lunghe (alcuni Pragmatic Engineer > 20k chars) saturano il
// context utile. La parte rilevante e' quasi sempre nei primi paragrafi.
const MAX_SOURCE_CHARS = 8000;

function truncate(text: string, max: number): string {
  if (text.length <= max) return text;
  return text.slice(0, max) + "\n\n[...testo troncato per limite contesto]";
}

export async function generateLinkedInPost(args: {
  sourceTitle?: string | null;
  sourceUrl?: string | null;
  sourceText: string;
}): Promise<string> {
  const env = serverEnv();
  const client = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY });

  const userPrompt = [
    args.sourceTitle ? `Titolo: ${args.sourceTitle}` : null,
    args.sourceUrl ? `URL sorgente da includere nel post: ${args.sourceUrl}` : null,
    `\nContenuto:\n${truncate(args.sourceText, MAX_SOURCE_CHARS)}`,
  ]
    .filter(Boolean)
    .join("\n");

  const response = await withGeminiRetry(
    () =>
      client.models.generateContent({
        model: env.GEMINI_MODEL,
        config: { systemInstruction: SYSTEM_PROMPT },
        contents: userPrompt,
      }),
    {
      onRetry: (attempt, _err, delay) =>
        console.warn(`[gemini] retry ${attempt} dopo ${delay}ms (text generation)`),
    },
  );

  const text = response.text;
  if (!text) {
    throw new Error("Gemini ha risposto senza testo (possibile filter safety o quota esaurita)");
  }
  return text.trim();
}
