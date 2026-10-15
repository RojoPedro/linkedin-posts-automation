import { GoogleGenAI } from "@google/genai";
import { serverEnv } from "@/lib/env";
import { withGeminiRetry } from "@/lib/llm/retry";

export interface CandidateIdea {
  id: string;
  source_title: string | null;
  source_text: string;
  topic: string;
  source_url: string | null;
}

export interface CuratedSelection {
  selected_id: string;
  topic: string;
  headline_summary: string;
  curator_rationale: string;
}

const CURATOR_SYSTEM_PROMPT = `Sei l'Editor-in-Chief e Curatore di "Outlinked", una testata digitale pragmatica focalizzata su 3 pilastri:
1. Finanza Personale (Italia/UE: mutui, tassi BCE, investimenti reali, inflazione, conti)
2. Tecnologia & Innovazione (AI, software, hardware, impatto reale sul lavoro, privacy/regolamentazioni)
3. Crescita Personale & Carriera (produttività reale, psicologia del lavoro, competenze)

Il tuo compito è analizzare la lista di notizie/articoli candidati estratti dai feed RSS del giorno e SCEGLIERE L'UNICA NOTIZIA MIGLIORE da trasformare nel post del giorno.

CRITERI DI SELEZIONE:
1. ALTO LIVELLO DI DIBATTITO & INTERESSE: Notizia calda, controversa o con forte impatto pratico sulle persone.
2. DENSITÀ DI FATTI E NUMERI: Privilegia articoli con dati concreti, nomi, cifre, studi o eventi reali (scarta comunicati stampa vaghi o fuffa).
3. RILEVANZA PER L'ITALIA/EUROPA: Deve interessare un lettore italiano/europeo.
4. VARIETÀ: Cerca un equilibrio tra Finanza, Tech e Crescita.

OUTPUT:
Restituisci SOLO un JSON valido (senza markdown o backtick) con questa struttura:
{
  "selected_id": "id della notizia scelta",
  "topic": "finance" | "tech" | "growth",
  "headline_summary": "1 riga riassuntiva di cosa tratta la notizia",
  "curator_rationale": "Breve spiegazione (1-2 frasi) del perché questa è la notizia più interessante di oggi"
}`;

export async function selectBestDailyIdea(
  candidates: CandidateIdea[],
): Promise<CuratedSelection | null> {
  if (!candidates || candidates.length === 0) return null;
  if (candidates.length === 1) {
    const single = candidates[0];
    return {
      selected_id: single.id,
      topic: single.topic || "tech",
      headline_summary: single.source_title ?? "Notizia del giorno",
      curator_rationale: "Unica notizia disponibile per la giornata.",
    };
  }

  const env = serverEnv();
  const client = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY });

  // Prepariamo un estratto compatto di ciascun candidato
  const candidatesPayload = candidates.slice(0, 20).map((c, i) => ({
    index: i + 1,
    id: c.id,
    title: c.source_title,
    topic: c.topic,
    snippet: c.source_text ? c.source_text.slice(0, 600) : "",
    url: c.source_url,
  }));

  const userPrompt = `Ecco le notizie candidate di oggi. Scegli la migliore:\n\n${JSON.stringify(candidatesPayload, null, 2)}`;

  const response = await withGeminiRetry(
    () =>
      client.models.generateContent({
        model: env.GEMINI_MODEL,
        config: {
          systemInstruction: CURATOR_SYSTEM_PROMPT,
          responseMimeType: "application/json",
        },
        contents: userPrompt,
      }),
    { context: "gemini.curator-selection" },
  );

  const text = response.text;
  if (!text) throw new Error("Gemini non ha restituito testo per la selezione dell'idea del giorno");

  const cleanJson = text
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  let parsed: CuratedSelection;
  try {
    parsed = JSON.parse(cleanJson) as CuratedSelection;
  } catch (e) {
    throw new Error(`Parse JSON Curator fallita: ${e instanceof Error ? e.message : e}`);
  }

  // Verifica che l'ID selezionato esista davvero tra i candidati
  const exists = candidates.some((c) => c.id === parsed.selected_id);
  if (!exists) {
    // Fallback al primo candidato se Gemini ha allucinato un ID
    const fallback = candidates[0];
    return {
      selected_id: fallback.id,
      topic: fallback.topic || "tech",
      headline_summary: fallback.source_title ?? "Notizia del giorno",
      curator_rationale: "Selezione di fallback automatica.",
    };
  }

  return parsed;
}
