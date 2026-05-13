import { serverEnv } from "@/lib/env";

/**
 * Verifica che una richiesta a un endpoint cron/webhook abbia il CRON_SECRET
 * giusto. Vercel Cron invia Authorization: Bearer <secret>. Lo scraper di
 * GitHub Actions usa lo stesso schema.
 */
export function isAuthorizedCronRequest(req: Request): boolean {
  const auth = req.headers.get("authorization");
  if (!auth) return false;
  const expected = `Bearer ${serverEnv().CRON_SECRET}`;
  return timingSafeEqual(auth, expected);
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let result = 0;
  for (let i = 0; i < a.length; i++) {
    result |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return result === 0;
}
