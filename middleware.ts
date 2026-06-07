import { NextResponse, type NextRequest } from "next/server";

/**
 * Routing per hostname: stesso deployment, due superfici.
 *
 *   - host == BLOG_HOST   -> blog pubblico. Raggiungibile SOLO /blog* ;
 *                            ogni altra path viene riscritta alla home del blog,
 *                            e /api e' bloccato (404). La dashboard non e'
 *                            accessibile da questo dominio.
 *   - qualsiasi altro host -> dashboard (comportamento attuale, invariato).
 *                            Le pagine /blog restano visibili (utile in dev/preview).
 *
 * La superficie scelta viene passata al root layout via header
 * `x-outlinked-surface`, che decide quale chrome renderizzare.
 *
 * Se BLOG_HOST non e' configurato (es. in locale), nessun host e' "blog":
 * la dashboard resta su / e il blog e' raggiungibile via /blog. Default sicuro.
 */

const SURFACE_HEADER = "x-outlinked-surface";

export function middleware(req: NextRequest) {
  const host = (req.headers.get("host") ?? "").toLowerCase();
  const blogHost = process.env.BLOG_HOST?.toLowerCase();
  const { pathname } = req.nextUrl;

  const isBlogHost = Boolean(blogHost) && host === blogHost;
  const isBlogPath = pathname === "/blog" || pathname.startsWith("/blog/");

  if (isBlogHost) {
    // Nessuna API esposta sul dominio pubblico.
    if (pathname.startsWith("/api")) {
      return new NextResponse("Not found", { status: 404 });
    }
    // Tutto cio' che non e' il blog viene riportato alla home del blog.
    if (!isBlogPath) {
      const url = req.nextUrl.clone();
      url.pathname = "/blog";
      return NextResponse.rewrite(url, {
        request: { headers: withSurface(req, "public") },
      });
    }
    return NextResponse.next({
      request: { headers: withSurface(req, "public") },
    });
  }

  // Host non-blog (dashboard / dev / preview): tutto accessibile.
  return NextResponse.next({
    request: { headers: withSurface(req, isBlogPath ? "public" : "dashboard") },
  });
}

function withSurface(req: NextRequest, surface: "public" | "dashboard"): Headers {
  const headers = new Headers(req.headers);
  headers.set(SURFACE_HEADER, surface);
  return headers;
}

export const config = {
  // Salta gli asset statici; gira su tutto il resto (incluse le /api,
  // che vanno bloccate sul dominio blog).
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg).*)"],
};
