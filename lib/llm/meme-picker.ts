import { GoogleGenAI } from "@google/genai";
import { serverEnv } from "@/lib/env";
import { withGeminiRetry } from "@/lib/llm/retry";
import type { ImgflipTemplate } from "@/lib/image/imgflip";

const SYSTEM_PROMPT = `Sei un autore di meme tech in italiano. Dato un articolo, scegli il template di meme piu' azzeccato per commentare ironicamente il topic.

REGOLE PER LA SCELTA DEL TEMPLATE:
- Devi scegliere UN template tra quelli che ti sono passati nell'elenco utente (campo "available_templates"). USA il loro "id" esatto.
- Privilegia template con pattern semantico chiaro che fitta col messaggio:
  - Drake / Drakeposting -> preferenza tra opzione A (negativa) vs B (positiva)
  - Distracted Boyfriend -> ignorare ovvio in favor di novita' luccicosa
  - Two Buttons -> dilemma tra due scelte difficili
  - Galaxy Brain / Expanding Brain -> escalation di idee da banale a folle (n step)
  - Change My Mind -> opinione provocatoria che invita dissenso
  - Roll Safe / Think About It -> pseudo-saggezza, hack mentale
  - Is This A Pigeon -> confusione/etichettatura sbagliata di qualcosa
  - Sad Pablo Escobar / Sad Keanu / Waiting Skeleton -> attesa frustrante / nostalgia
  - Stonks / Not Stonks -> guadagno/perdita finanziaria assurda
  - Mocking SpongeBob -> deridere un'opinione comune scritta sopra
  - Hide The Pain Harold -> sopportare situazione disagevole con sorriso forzato
  - Two SpiderMen Pointing -> due cose simili che si accusano
  - Panik Kalm Panik -> oscillazione emozionale tra panico e calma
  - Always Has Been -> rivelazione che qualcosa era sempre stato cosi'
  - Tuxedo Winnie The Pooh -> stessa cosa ma versione fancy vs base

REGOLE PER LE CAPTION:
- Il NUMERO di caption (box_texts.length) DEVE essere ESATTAMENTE box_count del template scelto.
  Esempio: se scegli "Drake" (box_count=2), devi scrivere 2 testi. Se "Distracted Boyfriend" (box_count=3), 3.
- Rispetta il pattern semantico del template (vedi sopra). Non mettere captions a caso.
- Italiano, ironico, intelligente. Max 70 chars per box. Mai hashtag, mai buzzword vuote.
- Se il template ha solo 1 box, e' uno statement provocatorio sul topic.

OUTPUT JSON (zero preamboli, niente backtick, niente markdown):
{
  "template_id": "id esatto dalla lista",
  "template_name": "nome per debug",
  "rationale": "1 frase breve sul perche' fitta",
  "box_texts": ["box 1", "box 2", ...]
}`;

export interface MemePick {
  template_id: string;
  template_name: string;
  rationale: string;
  box_texts: string[];
}

export async function pickMemeForPost(args: {
  sourceTitle?: string | null;
  sourceText: string;
  availableTemplates: ImgflipTemplate[];
}): Promise<MemePick> {
  const env = serverEnv();
  const client = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY });

  // Mando lista compatta: id, name, box_count. Non manda url/dim (irrilevanti per scelta).
  const templates = args.availableTemplates.map((t) => ({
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
    { context: "gemini.meme-picker" },
  );

  const text = response.text;
  if (!text) throw new Error("Gemini ha risposto senza testo (meme picker)");

  let parsed: MemePick;
  try {
    parsed = JSON.parse(text) as MemePick;
  } catch (e) {
    throw new Error(
      `Parse JSON meme-picker fallita: ${e instanceof Error ? e.message : e}. Raw: ${text.slice(0, 200)}`,
    );
  }

  // Valida che il template scelto sia in lista e che box_texts.length sia giusto
  const chosen = args.availableTemplates.find((t) => t.id === parsed.template_id);
  if (!chosen) {
    throw new Error(
      `Template scelto '${parsed.template_id}' non in lista disponibili (${args.availableTemplates.length} templates)`,
    );
  }
  if (!Array.isArray(parsed.box_texts) || parsed.box_texts.length !== chosen.box_count) {
    throw new Error(
      `Template '${chosen.name}' richiede ${chosen.box_count} box, AI ne ha generati ${parsed.box_texts?.length ?? 0}`,
    );
  }

  return parsed;
}
