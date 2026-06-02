import { GoogleGenAI } from "@google/genai";
import { serverEnv } from "@/lib/env";
import { withGeminiRetry } from "@/lib/llm/retry";

const SYSTEM_PROMPT = `Estrai dal contenuto di un articolo i metadati per il pannello "titolone" stile Datapizza/Outlinked che andra' sopra a un meme.

REGOLE:
- title: titolo accattivante italiano, MAX 10-12 parole totali, 2-3 righe quando andato a capo naturalmente.
  Usa [[ ]] per marcare 1-2 keyword da colorare (max 2 totali). Primo [[..]] = viola, secondo = blu.
  Evita iniziare con "Esiste", "Come", "Perche'" — sii diretto, una claim.
  Esempio: "Il mercato nero da [[6 milioni]] su [[GitHub]]".
- subtitle: una riga sotto il titolo, 6-12 parole, dark navy. Aggiunge contesto al titolo, non lo ripete.

Output: SOLO JSON valido, niente preamboli, niente backtick:
{
  "title": "...",
  "subtitle": "..."
}`;

export interface HeaderMetadata {
  title: string;
  subtitle: string;
}

export async function extractHeaderMetadata(args: {
  sourceTitle?: string | null;
  sourceText: string;
}): Promise<HeaderMetadata> {
  const env = serverEnv();
  const client = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY });

  const userPrompt = [
    args.sourceTitle ? `Titolo: ${args.sourceTitle}` : null,
    `\nContenuto:\n${args.sourceText.slice(0, 6000)}`,
  ]
    .filter(Boolean)
    .join("\n");

  const response = await withGeminiRetry(
    () =>
      client.models.generateContent({
        model: env.GEMINI_MODEL,
        config: { systemInstruction: SYSTEM_PROMPT, responseMimeType: "application/json" },
        contents: userPrompt,
      }),
    { context: "gemini.header-metadata" },
  );

  const text = response.text;
  if (!text) throw new Error("Gemini ha risposto senza testo (header metadata)");

  try {
    const parsed = JSON.parse(text) as HeaderMetadata;
    if (!parsed.title || !parsed.subtitle) {
      throw new Error("header incompleto: " + JSON.stringify(parsed));
    }
    return parsed;
  } catch (e) {
    throw new Error(
      `Parse JSON header fallita: ${e instanceof Error ? e.message : e}. Raw: ${text.slice(0, 200)}`,
    );
  }
}
