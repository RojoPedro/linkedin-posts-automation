/**
 * Retry con backoff esponenziale + jitter per Gemini.
 * Riprova solo su errori transient: 503 UNAVAILABLE, 429 RATE_LIMIT, overload.
 */

interface RetryOpts {
  maxAttempts?: number;
  baseDelayMs?: number;
  onRetry?: (attempt: number, error: unknown, delayMs: number) => void;
}

export async function withGeminiRetry<T>(fn: () => Promise<T>, opts: RetryOpts = {}): Promise<T> {
  const maxAttempts = opts.maxAttempts ?? 4;
  const baseDelayMs = opts.baseDelayMs ?? 1500;

  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (e) {
      lastError = e;
      const retryable = isRetryable(e);
      if (!retryable || attempt === maxAttempts) {
        throw decorateError(e, attempt);
      }
      // Exponential backoff con jitter (0.7x..1.3x)
      const delay = Math.floor(
        baseDelayMs * Math.pow(2, attempt - 1) * (0.7 + Math.random() * 0.6),
      );
      opts.onRetry?.(attempt, e, delay);
      await sleep(delay);
    }
  }
  throw lastError;
}

function isRetryable(e: unknown): boolean {
  if (!e) return false;
  const text = e instanceof Error ? e.message : String(e);
  const lower = text.toLowerCase();
  return (
    text.includes("503") ||
    text.includes("UNAVAILABLE") ||
    text.includes("429") ||
    lower.includes("overloaded") ||
    lower.includes("high demand") ||
    lower.includes("rate limit") ||
    lower.includes("resource_exhausted") ||
    lower.includes("internal") // 500 generici di Google
  );
}

function decorateError(e: unknown, attempts: number): Error {
  const original = e instanceof Error ? e.message : String(e);
  if (original.includes("503") || /high demand|UNAVAILABLE|overloaded/i.test(original)) {
    return new Error(
      `Gemini sovraccarico (503 UNAVAILABLE) dopo ${attempts} tentativi. Riprova tra 1-2 minuti.`,
    );
  }
  if (original.includes("429") || /rate.?limit|exhausted/i.test(original)) {
    return new Error(
      `Quota Gemini esaurita (${attempts} tentativi). Aspetta qualche minuto o controlla la dashboard ai.dev.`,
    );
  }
  return e instanceof Error ? e : new Error(original);
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}
