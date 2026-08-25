import { NextResponse, type NextRequest } from "next/server";

/**
 * Routing per hostname: stesso deployment, due superfici.
 *
 *   - host == pedrorojo.com (o BLOG_HOST) -> blog pubblico.
 *                            La home (/) mostra direttamente il blog;
 *                            Le API pubbliche (/api/newsletter, /api/posts/.../vote, webhook) sono permesse;
 *                            La dashboard admin resta protetta su altri host (es. outlinked-dashboard.vercel.app).
 *   - qualsiasi altro host -> dashboard admin & anteprima completa.
 */

const SURFACE_HEADER = "x-outlinked-surface";

const BLOG_HOSTS = new Set([
  "pedrorojo.com",
  "www.pedrorojo.com",
]);

// Rotte API necessarie anche sul dominio pubblico del blog (iscrizioni, voti sondaggio, webhooks)
const ALLOWED_PUBLIC_API_PREFIXES = [
  "/api/newsletter",
  "/api/posts/", // per /api/posts/[id]/vote
  "/api/telegram",
  "/api/approval",
  "/api/cron",
];

export function middleware(req: NextRequest) {
  const host = (req.headers.get("host") ?? "").toLowerCase().split(":")[0];
  const envBlogHost = process.env.BLOG_HOST?.toLowerCase().split(":")[0];
  const { pathname } = req.nextUrl;

  const isBlogHost = BLOG_HOSTS.has(host) || (Boolean(envBlogHost) && host === envBlogHost);
  const isBlogPath = pathname === "/blog" || pathname.startsWith("/blog/");

  if (isBlogHost) {
    // Gestione API sul dominio pubblico
    if (pathname.startsWith("/api")) {
      const isAllowedApi = ALLOWED_PUBLIC_API_PREFIXES.some((prefix) =>
        pathname.startsWith(prefix),
      );
      if (!isAllowedApi) {
        return new NextResponse("Not found", { status: 404 });
      }
      return NextResponse.next();
    }

    // Risorse SEO essenziali (sitemap.xml, robots.txt, llms.txt, icone)
    if (
      pathname === "/sitemap.xml" ||
      pathname === "/robots.txt" ||
      pathname === "/llms.txt" ||
      pathname === "/icon.svg" ||
      pathname === "/favicon.ico"
    ) {
      return NextResponse.next();
    }

    // Su pedrorojo.com, la root "/" o qualsiasi path non-blog viene riscritta direttamente alla home del blog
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

  // Host dashboard / preview Vercel: tutto accessibile normalmente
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
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg).*)"],
};
