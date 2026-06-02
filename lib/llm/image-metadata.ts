import { GoogleGenAI } from "@google/genai";
import { serverEnv } from "@/lib/env";
import { withGeminiRetry } from "@/lib/llm/retry";

const SYSTEM_PROMPT = `Estrai dal contenuto di un articolo i metadati per generare un'immagine in stile editoriale "Datapizza" (titolone bold con keyword colorate + immagine concettuale sotto).

REGOLE:
- title: titolo accattivante italiano, MAX 10-12 parole totali, 2-3 righe quando andato a capo naturalmente.
- usa [[ ]] per marcare 1-2 keyword da colorare (max 2 totali). Il primo segmento [[..]] sara' colorato rosso/accent, il secondo blu.
- evita iniziare con "Esiste", "Come", "Perche'" — sii diretto, una claim. Es: "Il mercato nero da [[6 milioni]] su GitHub".
- subtitle: una riga grigia subito sotto, 6-10 parole, complementare al titolo (non lo ripete).
- image_prompt: in INGLESE, descrive una illustrazione conceptual editorial che evoca il tema. CRITICO: "NO text, NO captions, NO words" sempre incluso. Stile: "minimalist editorial illustration", "vibrant colors", "metaphorical", "abstract". Niente persone riconoscibili. NO meme.

Output: SOLO JSON valido, niente preamboli, niente backtick:
{
  "title": "...",
  "subtitle": "...",
  "image_prompt": "..."
}`;

export interface ImageMetadata {
  title: string;
  subtitle: string;
  image_prompt: string;
}

export async function extractImageMetadata(args: {
  sourceTitle?: string | null;
  sourceText: string;
}): Promise<ImageMetadata> {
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
    {
      onRetry: (attempt, _err, delay) =>
        console.warn(`[gemini] retry ${attempt} dopo ${delay}ms (image metadata)`),
    },
  );

  const text = response.text;
  if (!text) throw new Error("Gemini ha risposto senza testo (metadata immagine)");

  try {
    const parsed = JSON.parse(text) as ImageMetadata;
    if (!parsed.title || !parsed.subtitle || !parsed.image_prompt) {
      throw new Error("metadata incompleti: " + JSON.stringify(parsed));
    }
    return parsed;
  } catch (e) {
    throw new Error(
      `Parse JSON image metadata fallita: ${e instanceof Error ? e.message : e}. Raw: ${text.slice(0, 200)}`,
    );
  }
}
