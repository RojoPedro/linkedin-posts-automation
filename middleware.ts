import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

/**
 * Basic auth per la dashboard. Niente UI di login: il browser mostra il prompt
 * nativo e cacha la credenziale per la sessione. Per uso personale basta cosi'.
 *
 * - Le API routes (/api/*) bypassano questo middleware: hanno auth propria
 *   (CRON_SECRET per cron/webhook, oppure sono OAuth callback pubblici).
 * - Se DASHBOARD_PASSWORD non e' settata (es. local dev), tutto e' aperto.
 */
export function middleware(req: NextRequest) {
  const password = process.env.DASHBOARD_PASSWORD;
  if (!password) return NextResponse.next();

  const auth = req.headers.get("authorization");
  if (auth) {
    const [scheme, b64] = auth.split(" ");
    if (scheme === "Basic" && b64) {
      const decoded = Buffer.from(b64, "base64").toString();
      const sep = decoded.indexOf(":");
      const provided = sep === -1 ? decoded : decoded.slice(sep + 1);
      if (timingSafeEqual(provided, password)) {
        return NextResponse.next();
      }
    }
  }

  return new NextResponse("Auth required", {
    status: 401,
    headers: { "WWW-Authenticate": 'Basic realm="linkedin-posts-automation"' },
  });
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let result = 0;
  for (let i = 0; i < a.length; i++) {
    result |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return result === 0;
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico).*)"],
};
