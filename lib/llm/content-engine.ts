import { GoogleGenAI } from "@google/genai";
import { serverEnv } from "@/lib/env";
import { withGeminiRetry } from "@/lib/llm/retry";
import type { ImgflipTemplate } from "@/lib/image/imgflip";
import type { PollOption, SponsoredCard } from "@/lib/types/database";

import { buildAmazonAffiliateUrl } from "@/lib/affiliate/amazon";

export interface CompleteBlogPostOutput {
  header: {
    title: string; // con [[parole]] per evidenziare
    subtitle: string;
  };
  meme: {
    template_id: string;
    template_name: string;
    rationale: string;
    box_texts: string[];
  };
  tldr: [string, string, string]; // Esattamente 3 bullet points
  critical_analysis: string; // Corpo dell'analisi critica razionale
  takeaway: string; // "Cosa significa per te"
  poll: {
    question: string;
    option_1: string;
    option_2: string;
  };
  recommendation: {
    sponsor_name: string; // es: "Lettura Consigliata", "Tech Pick", "Finanza Pratica"
    title: string; // es: "Libro: 'Chip War: La guerra del silicio' di Chris Miller"
    description: string; // 1-2 frasi del perché è il perfetto approfondimento per questo articolo
    search_keywords: string; // parole chiave pulite per la ricerca esatta su Amazon (es: "Chip War Chris Miller libro italiano")
  };
  linkedin_post: string; // Testo pronto per LinkedIn (senza markdown)
}

const CONTENT_ENGINE_SYSTEM_PROMPT = `Sei l'autore principale di "Outlinked", una pubblicazione digitale italiana con un approccio critico, razionale e anti-hype (alla salvatore aranzulla per la chiarezza pratica + Financial Times / The Verge per la lucidità analitica).

Il tuo obiettivo è trasformare la notizia/articolo in un pacchetto completo e ad altissima qualità.

LINEA EDITORIALE:
- Tono: Pragmatico, lucido, brillante, critico ma non cinico. Mai toni da "fuffaguru" o hype esagerato ("Questa AI cambierà TUTTO!").
- Analisi: Metti sempre a nudo chi ci guadagna, chi ci perde, i numeri reali, i limiti tecnici o finanziari, e cosa cambia davvero per le persone.

STRUTTURA DELL'OUTPUT RICHIESTO:

1. HEADER:
   - title: Titolo claim forte, MAX 10-12 parole. Usa [[ ]] per evidenziare 1-2 keyword chiave che verranno colorate (es: "Tassi BCE e [[Tagli dei Mutui]]: Quanto [[Risparmierai]] Davvero?").
   - subtitle: 1 riga esplicativa (8-14 parole).

2. MEME:
   - Scegli un template da "available_templates" (usa l'ID esatto).
   - Privilegia template con pattern semantico logico (Drake, Distracted Boyfriend, Two Buttons, Galaxy Brain, Stonks, Waiting Skeleton, Panik Kalm Panik, Clown Applying Makeup, etc.).
   - box_texts: Array di stringhe con lunghezza ESATTAMENTE pari al box_count del template. Testo in italiano, arguto, ironico.

3. TL;DR (Esattamente 3 bullet points):
   - Punto 1: IL FATTO (Cosa è successo in sintesi estrema)
   - Punto 2: IL DATO CHIAVE (Numeri, percentuali, date o nomi specifici)
   - Punto 3: L'IMPATTO (La conseguenza diretta)

4. ANALISI CRITICA (critical_analysis):
   - 2-4 paragrafi scorrevoli (200-350 parole).
   - Struttura: Il contesto reale -> Cosa c'è sotto il marketing -> I limiti o rischi reali -> Dati oggettivi.
   - Niente preamboli inutili.

5. TAKEAWAY (takeaway):
   - 1-2 frasi chiare che rispondono a: "Cosa significa questo per te / per il tuo portafoglio o lavoro?"

6. SONDAGGIO (poll):
   - question: Domanda provocatoria o di dibattito per la community (es: "I tagli dei tassi porteranno vero risparmio o solo fumo?").
   - option_1: Prima opzione con emoji (es: "👍 Reale Risparmio").
   - option_2: Seconda opzione con emoji (es: "👎 Solo Fumo / Illusione").

7. RACCOMANDAZIONE AMAZON IPER-CONTESTUALE (recommendation):
   - Scegli un libro, saggio classico/bestseller o dispositivo/gadget reale su Amazon.it STRETTAMENTE CORRELATO a questo articolo.
   - CONSIGLIA SOLO prodotti o libri realmente esistenti, best seller e pubblicati in italiano su Amazon.it (es. "La psicologia dei soldi" di Morgan Housel, "L'investitore intelligente" di Benjamin Graham, "Atomic Habits" di James Clear, "Deep Work" di Cal Newport, "Chip War" di Chris Miller, "Il cigno nero" di Taleb, "Kindle Paperwhite", "YubiKey", ecc.).
   - sponsor_name: "Lettura Consigliata", "Tech Pick", o "Approfondimento"
   - title: Nome del libro o prodotto + autore (es. "Libro: 'La psicologia dei soldi' di Morgan Housel")
   - description: 1-2 frasi che spiegano perché chi legge questo articolo dovrebbe leggerlo/acquistarlo.
   - search_keywords: REGOLA FERREA: scrivi da 2 a 4 parole chiave pulite in italiano senza NESSUNA virgoletta, due punti o punteggiatura (es: "Psicologia dei soldi Morgan Housel libro" oppure "Atomic Habits James Clear libro" oppure "Kindle Paperwhite Amazon").

8. POST LINKEDIN (linkedin_post):
   - FORMATO CORTO, SHARP & DIRETTO (280-480 caratteri MAX). Zero preamboli, zero brodo.
   - Testo piano (ZERO markdown: niente ** **, niente elenchi puntati con trattini).
   - Struttura:
     * RIGA 1: Hook magnetico ad altissimo impatto (domanda provocatoria, contraddizione o dato shock).
     * RIGA 2-3: La sintesi cruda e lucida in 2 frasi: la verità sotto l'hype o la conseguenza pratica reale.
     * RIGA 4: Invito naturale e diretto a sfogliare il carosello/documento allegato (es: "Nel carosello qui sotto trovi l'analisi slide per slide ➔" oppure "Scorri il documento per vedere tutti i dati e il confronto dettagliato 👇").
     * RIGA 5: Domanda breve per stimolare i commenti della community (es: "Voi come la vedete?").
     * Max 2-3 hashtag puliti alla fine (es. #tech #finanza #innovazione).
   - NOTA: NON inserire link nel testo generato, il link all'analisi completa sul blog verrà aggiunto automaticamente dal sistema in coda.

FORMATO OUTPUT:
Restituisci ESCLUSIVAMENTE un JSON valido (senza markdown o backtick intorno) conforme a questo schema:
{
  "header": { "title": "...", "subtitle": "..." },
  "meme": { "template_id": "...", "template_name": "...", "rationale": "...", "box_texts": ["..."] },
  "tldr": ["punto 1", "punto 2", "punto 3"],
  "critical_analysis": "...",
  "takeaway": "...",
  "poll": { "question": "...", "option_1": "...", "option_2": "..." },
  "recommendation": {
    "sponsor_name": "...",
    "title": "...",
    "description": "...",
    "search_keywords": "..."
  },
  "linkedin_post": "..."
}`;

const MAX_SOURCE_CHARS = 7000;

export async function generateCompleteBlogPost(args: {
  sourceTitle?: string | null;
  sourceUrl?: string | null;
  sourceText: string;
  topic: string;
  availableTemplates: ImgflipTemplate[];
}): Promise<{
  output: CompleteBlogPostOutput;
  pollOptions: PollOption[];
  sponsoredCard: SponsoredCard;
}> {
  const env = serverEnv();
  const client = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY });

  const templatesPayload = args.availableTemplates.slice(0, 35).map((t) => ({
    id: t.id,
    name: t.name,
    box_count: t.box_count,
  }));

  const userPrompt = [
    args.sourceTitle ? `Titolo Articolo: ${args.sourceTitle}` : null,
    args.topic ? `Categoria: ${args.topic}` : null,
    args.sourceUrl ? `URL: ${args.sourceUrl}` : null,
    `\nContenuto Articolo:\n${args.sourceText.slice(0, MAX_SOURCE_CHARS)}`,
    `\navailable_templates:\n${JSON.stringify(templatesPayload)}`,
  ]
    .filter(Boolean)
    .join("\n");

  const response = await withGeminiRetry(
    () =>
      client.models.generateContent({
        model: env.GEMINI_MODEL,
        config: {
          systemInstruction: CONTENT_ENGINE_SYSTEM_PROMPT,
          responseMimeType: "application/json",
        },
        contents: userPrompt,
      }),
    { context: "gemini.content-engine-v2" },
  );

  const text = response.text;
  if (!text) throw new Error("Gemini non ha restituito output per il Content Engine");

  const cleanJson = text
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  let parsed: CompleteBlogPostOutput;
  try {
    parsed = JSON.parse(cleanJson) as CompleteBlogPostOutput;
  } catch (e) {
    throw new Error(`Parse JSON Content Engine fallita: ${e instanceof Error ? e.message : e}`);
  }

  // Validazione template meme robusta
  if (!parsed.meme) {
    parsed.meme = {
      template_id: "",
      template_name: "",
      rationale: "",
      box_texts: [],
    };
  }
  if (!Array.isArray(parsed.meme.box_texts)) {
    parsed.meme.box_texts = [];
  }

  const defaultFallback: ImgflipTemplate = {
    id: "181913649",
    name: "Drake Hotline Bling",
    url: "https://i.imgflip.com/30b1gx.jpg",
    width: 1200,
    height: 1200,
    box_count: 2,
  };
  const fallbackTemplate = args.availableTemplates[0] || defaultFallback;
  const chosen = args.availableTemplates.find((t) => t.id === parsed.meme.template_id);

  if (!chosen) {
    parsed.meme.template_id = fallbackTemplate.id;
    parsed.meme.template_name = fallbackTemplate.name;
    parsed.meme.box_texts = Array(fallbackTemplate.box_count).fill("Outlinked Take");
  } else if (parsed.meme.box_texts.length !== chosen.box_count) {
    if (parsed.meme.box_texts.length < chosen.box_count) {
      while (parsed.meme.box_texts.length < chosen.box_count) {
        parsed.meme.box_texts.push("");
      }
    } else {
      parsed.meme.box_texts = parsed.meme.box_texts.slice(0, chosen.box_count);
    }
  }

  // Costruisci le opzioni del sondaggio con 0 voti iniziali
  const pollOptions: PollOption[] = [
    { id: 1, label: parsed.poll?.option_1 || "👍 D'accordo", votes: 0 },
    { id: 2, label: parsed.poll?.option_2 || "👎 Non d'accordo", votes: 0 },
  ];

  // Costruisci la card di affiliazione Amazon iper-contestuale con query sanificata e garantita
  const rec = parsed.recommendation;
  const searchKeywords = rec?.search_keywords || rec?.title || `${args.topic} saggio`;
  const amazonSearchUrl = buildAmazonAffiliateUrl(searchKeywords, args.topic);

  const sponsoredCard: SponsoredCard = {
    sponsor_name: rec?.sponsor_name || "Consigliato",
    badge: "Consigliato",
    title: rec?.title || "Lettura consigliata di approfondimento",
    description:
      rec?.description ||
      "Approfondisci i temi e le implicazioni di questo articolo con le migliori letture e strumenti dedicati.",
    cta_text: "Vedi su Amazon.it →",
    cta_url: amazonSearchUrl,
  };

  return {
    output: parsed,
    pollOptions,
    sponsoredCard,
  };
}
