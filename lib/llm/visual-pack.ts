import { GoogleGenAI } from "@google/genai";
import { serverEnv } from "@/lib/env";
import { withGeminiRetry } from "@/lib/llm/retry";
import type { ImgflipTemplate } from "@/lib/image/imgflip";

const SYSTEM_PROMPT = `Sei un autore di contenuti tech in italiano. Dato un articolo, produci IN UNA SOLA RISPOSTA i metadati per il "visual pack" del post LinkedIn: il pannello titolone (alla Datapizza) e il meme che lo accompagnera'.

==== HEADER (pannello titolone) ====
- title: titolo accattivante italiano, MAX 10-12 parole totali. Usa [[ ]] per marcare 1-2 keyword da colorare (max 2). Primo [[..]] = viola, secondo = blu. Evita iniziare con "Esiste", "Come", "Perche'" — sii diretto, una claim.
- subtitle: una riga sotto, 6-12 parole, contesto aggiuntivo, non ripete il titolo.

==== MEME (pattern semantici da rispettare) ====
- Scegli UN template dalla "available_templates" (campo nel messaggio user). USA l'id ESATTO.
- Privilegia template con pattern semantico chiaro:
  - Drake / Drakeposting (2 box) -> preferenza A (no) vs B (si')
  - Distracted Boyfriend (3 box) -> ignorare ovvio per novita' luccicosa
  - Two Buttons (3 box) -> dilemma tra due scelte difficili
  - Galaxy Brain (4 box) -> escalation di idee da banale a folle
  - Change My Mind (1 box) -> opinione provocatoria
  - Roll Safe Think About It (1 box) -> pseudo-saggezza, life hack
  - Is This A Pigeon (3 box) -> confusione/etichettatura sbagliata
  - Sad Pablo Escobar / Waiting Skeleton -> attesa frustrante
  - Stonks / Not Stonks (1 box) -> mossa finanziaria assurda
  - Mocking SpongeBob (2 box) -> deridere opinione comune
  - Hide The Pain Harold (2 box) -> sopportare disagio con sorriso
  - Two SpiderMen Pointing (2 box) -> due cose simili che si accusano
  - Panik Kalm Panik (3 box) -> oscillazione panico/calma
  - Always Has Been (2 box) -> rivelazione "era sempre cosi'"
  - Tuxedo Winnie The Pooh (2 box) -> versione base vs fancy

CAPTION:
- box_texts.length DEVE essere ESATTAMENTE box_count del template scelto.
- Italiano, ironico, intelligente. Max 70 chars per box. Mai hashtag/buzzword.
- Rispetta il pattern semantico (non box random).

==== OUTPUT JSON ====
SOLO JSON valido, niente preamboli, niente backtick, niente markdown:

{
  "header": {
    "title": "...",
    "subtitle": "..."
  },
  "meme": {
    "template_id": "id esatto dalla lista",
    "template_name": "nome per debug",
    "rationale": "1 frase breve perche' fitta",
    "box_texts": ["box 1", "box 2", ...]
  }
}`;

export interface VisualPack {
  header: { title: string; subtitle: string };
  meme: {
    template_id: string;
    template_name: string;
    rationale: string;
    box_texts: string[];
  };
}

/**
 * Una sola call Gemini che produce header + meme picks insieme.
 * Sostituisce le precedenti extractHeaderMetadata + pickMemeForPost (dimezza
 * il consumo di quota per ogni generazione visual).
 */
export async function extractVisualPack(args: {
  sourceTitle?: string | null;
  sourceText: string;
  availableTemplates: ImgflipTemplate[];
}): Promise<VisualPack> {
  const env = serverEnv();
  const client = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY });

  // Mando solo top 30 templates (meno tokens, scelte comunque ampie).
  const templates = args.availableTemplates.slice(0, 30).map((t) => ({
    id: t.id,
    name: t.name,
    box_count: t.box_count,
  }));

  const userPrompt = [
    args.sourceTitle ? `Titolo articolo: ${args.sourceTitle}` : null,
    `\nContenuto:\n${args.sourceText.slice(0, 6000)}`,
    `\navailable_templates:\n${JSON.stringify(templates)}`,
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
    { context: "gemini.visual-pack" },
  );

  const text = response.text;
  if (!text) throw new Error("Gemini ha risposto senza testo (visual pack)");

  let parsed: VisualPack;
  try {
    parsed = JSON.parse(text) as VisualPack;
  } catch (e) {
    throw new Error(
      `Parse JSON visual-pack fallita: ${e instanceof Error ? e.message : e}. Raw: ${text.slice(0, 200)}`,
    );
  }

  if (!parsed.header?.title || !parsed.header?.subtitle) {
    throw new Error(`Header incompleto: ${JSON.stringify(parsed.header)}`);
  }

  // Valida meme contro la lista completa (non solo top 30 — l'AI dovrebbe averla
  // scelta da lì comunque)
  const chosen = args.availableTemplates.find((t) => t.id === parsed.meme?.template_id);
  if (!chosen) {
    throw new Error(
      `Template scelto '${parsed.meme?.template_id}' non in lista (${args.availableTemplates.length} totali)`,
    );
  }
  if (!Array.isArray(parsed.meme.box_texts) || parsed.meme.box_texts.length !== chosen.box_count) {
    throw new Error(
      `Template '${chosen.name}' richiede ${chosen.box_count} box, AI ne ha generati ${parsed.meme.box_texts?.length ?? 0}`,
    );
  }

  return parsed;
}
