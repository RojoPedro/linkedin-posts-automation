/**
 * Retry con backoff esponenziale + jitter per Gemini.
 * Riprova solo su errori transient: 503, 500, 429, overload.
 * Distingue tra codici per messaggi utili e log strutturati.
 */

interface RetryOpts {
  maxAttempts?: number;
  baseDelayMs?: number;
  context?: string; // es. "text-generation", "image-metadata"
}

interface GeminiErrorInfo {
  code: number | null;
  status: string | null;
  message: string;
  raw: string;
}

function describeError(e: unknown): GeminiErrorInfo {
  if (e instanceof Error) {
    // @google/genai SDK lancia ApiError con .status (HTTP code) o property `code`
    // su error nested. Anche eventuali fetch errors con .status.
    const anyE = e as unknown as Record<string, unknown>;
    let code: number | null = null;
    if (typeof anyE.status === "number") code = anyE.status;
    else if (typeof anyE.code === "number") code = anyE.code;
    else {
      // a volte nel messaggio c'e' JSON con "code": NNN
      const m = e.message.match(/"code"\s*:\s*(\d+)/);
      if (m) code = parseInt(m[1], 10);
    }
    let status: string | null = null;
    const sm = e.message.match(/"status"\s*:\s*"([A-Z_]+)"/);
    if (sm) status = sm[1];
    return { code, status, message: e.message, raw: e.message };
  }
  return { code: null, status: null, message: String(e), raw: String(e) };
}

function isRetryable(info: GeminiErrorInfo): boolean {
  // 429 NON e' retryable: rifare richieste con backoff esponenziale COMPONE
  // il problema (ogni retry brucia una quota slot, peggiorando il rate-limit
  // e rendendo IMPOSSIBILE recuperare per minuti). Surface immediato.
  if (info.code === 429 || info.status === "RESOURCE_EXHAUSTED") return false;

  if (info.code === 503 || info.code === 500) return true;
  const lower = info.message.toLowerCase();
  return (
    info.status === "UNAVAILABLE" ||
    info.status === "INTERNAL" ||
    /overloaded|high demand/.test(lower)
  );
}

function decorateError(info: GeminiErrorInfo, attempts: number): Error {
  // Mantieni il codice reale nel messaggio finale, non sempre 503!
  if (info.code === 503 || info.status === "UNAVAILABLE") {
    return new Error(
      `Gemini sovraccarico (503 UNAVAILABLE) dopo ${attempts} tentativi. Riprova tra 1-2 minuti.`,
    );
  }
  if (info.code === 500 || info.status === "INTERNAL") {
    return new Error(
      `Errore interno Gemini (500 INTERNAL) dopo ${attempts} tentativi. Spesso transitorio, riprova. Se persiste, controlla i log Vercel.`,
    );
  }
  if (info.code === 429 || info.status === "RESOURCE_EXHAUSTED") {
    // Free tier: 20 req/min, 250 req/giorno (gemini-2.5-flash).
    // Riprova tra 60 secondi. Per uso intensivo: attiva billing su Cloud
    // Console (costo ~$0.10-2/mese per i nostri volumi).
    return new Error(
      `Rate limit Gemini raggiunto. Sul free tier sono 20 richieste/minuto. Aspetta ~60s e riprova. Per limiti piu' alti attiva billing su Google Cloud Console.`,
    );
  }
  if (info.code === 400) {
    return new Error(
      `Richiesta non valida (400). Possibile contenuto bloccato da safety filter o input troppo lungo. Raw: ${info.raw.slice(0, 200)}`,
    );
  }
  if (info.code === 403) {
    return new Error(`Auth Gemini fallita (403). Chiave API non valida o ristretta. Raw: ${info.raw.slice(0, 200)}`);
  }
  return new Error(`Gemini errore: ${info.raw.slice(0, 300)}`);
}

export async function withGeminiRetry<T>(fn: () => Promise<T>, opts: RetryOpts = {}): Promise<T> {
  const maxAttempts = opts.maxAttempts ?? 4;
  const baseDelayMs = opts.baseDelayMs ?? 1500;
  const ctx = opts.context ?? "gemini";

  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (e) {
      lastError = e;
      const info = describeError(e);

      // Log strutturato sempre — visibile in Vercel Logs / dev console.
      console.error(`[${ctx}] tentativo ${attempt}/${maxAttempts} fallito`, {
        code: info.code,
        status: info.status,
        message: info.message.slice(0, 400),
      });

      if (!isRetryable(info) || attempt === maxAttempts) {
        throw decorateError(info, attempt);
      }

      const delay = Math.floor(
        baseDelayMs * Math.pow(2, attempt - 1) * (0.7 + Math.random() * 0.6),
      );
      console.warn(`[${ctx}] retry tra ${delay}ms`);
      await sleep(delay);
    }
  }
  throw lastError;
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}
