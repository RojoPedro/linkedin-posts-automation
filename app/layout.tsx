import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { isAuthenticated } from "@/lib/dashboard-auth";
import { AuthLink } from "@/components/auth-link";
import { CreateCustomNewsModal } from "@/components/create-custom-news-modal";
import { createServiceClient } from "@/lib/supabase/server";
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { ThemeProvider, ThemeScript } from "@/components/theme-provider";
import { ThemeToggle } from "@/components/theme-toggle";
import { EditorialBackground } from "@/components/editorial-background";
import "./globals.css";

import { NavNewsletterSlider } from "@/components/nav-newsletter-slider";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "https://outlinked.it"),
  title: {
    default: "Outlinked — Post LinkedIn & Meme Generator",
    template: "%s | Outlinked",
  },
  description:
    "Crea, programma e pubblica post LinkedIn con meme generati dall'AI.",
  openGraph: {
    title: "Outlinked — Cultura Formato Meme",
    description:
      "La cultura digitale, la finanza e il tech spiegati in formato meme: pillole critiche, dati reali e zero fuffa.",
    url: "https://pedrorojo.com",
    siteName: "Outlinked",
    locale: "it_IT",
    type: "website",
  },
};

async function unreadCounts(authed: boolean): Promise<{ ideas: number; drafts: number }> {
  if (!authed) return { ideas: 0, drafts: 0 };
  const supabase = createServiceClient();
  const [{ count: ideas }, { count: drafts }] = await Promise.all([
    supabase
      .from("posts")
      .select("id", { count: "exact", head: true })
      .eq("status", "pending")
      .eq("is_read", false),
    supabase
      .from("posts")
      .select("id", { count: "exact", head: true })
      .eq("status", "draft")
      .eq("is_read", false),
  ]);
  return { ideas: ideas ?? 0, drafts: drafts ?? 0 };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Il middleware imposta la superficie in base all'hostname.
  const surface = (await headers()).get("x-outlinked-surface");
  if (surface === "public") {
    return <PublicShell>{children}</PublicShell>;
  }

  const authed = await isAuthenticated();
  const unread = await unreadCounts(authed);

  return (
    <html lang="it" suppressHydrationWarning>
      <head>
        <ThemeScript />
      </head>
      <body className="min-h-screen bg-background text-foreground transition-colors duration-200">
        <ThemeProvider>
          <div className="mx-auto flex min-h-screen max-w-6xl flex-col">
            <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-border px-4 py-3 sm:px-6 sm:py-4">
              <Link href="/" title="Outlinked Dashboard — Pagina Principale" className="flex items-center gap-2 text-base font-semibold sm:text-lg">
                <span aria-hidden className="flex h-6 w-6 items-center justify-center rounded bg-[#1c79c4] text-[10px] font-black text-white">
                  out
                </span>
                Outlinked
              </Link>
              <nav className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-muted sm:gap-x-5 sm:text-sm">
                <Link href="/" title="Panoramica delle statistiche e pubblicazioni" className="hover:text-foreground">Overview</Link>
                <NavItem href="/ideas" label="Idee" badge={unread.ideas} title="Visualizza le idee estratte dai feed RSS" />
                <NavItem href="/drafts" label="Draft" badge={unread.drafts} title="Visualizza e modifica le bozze pronte" />
                <Link href="/history" title="Storico dei post pubblicati" className="hover:text-foreground">History</Link>
                <Link href="/sources" title="Gestione delle fonti RSS" className="hover:text-foreground">Sources</Link>
                <span className="hidden h-4 w-px bg-border sm:inline-block" aria-hidden />
                {authed && <CreateCustomNewsModal />}
                <AuthLink authed={authed} />
                <ThemeToggle />
              </nav>
            </header>
            <main className="flex-1 px-4 py-6 sm:px-6 sm:py-8">{children}</main>
            <footer className="border-t border-border px-4 py-4 text-xs text-muted sm:px-6">
              zero-cost stack: Next.js · Supabase · Gemini · GH Actions
            </footer>
          </div>
          <Analytics />
          <SpeedInsights />
        </ThemeProvider>
      </body>
    </html>
  );
}

/** Chrome del blog pubblico: supporto automatico e manuale Dark/Light */
function PublicShell({ children }: { children: React.ReactNode }) {
  return (
    <html lang="it" suppressHydrationWarning>
      <head>
        <ThemeScript />
      </head>
      <body className="min-h-screen bg-background text-foreground antialiased selection:bg-[#1c79c4] selection:text-white transition-colors duration-200">
        <ThemeProvider>
          {/* Micro-texture editoriale geometrica con mouse spotlight */}
          <EditorialBackground />

          <div className="relative z-10 flex min-h-screen flex-col">
            {/* Header a tutta larghezza incollato in cima con satinatura leggera cristallina (8px) */}
            <header className="fixed top-0 left-0 right-0 z-40 w-full border-b border-border/40 bg-background/30 dark:bg-background/40 backdrop-blur-[8px] transition-colors duration-200">
              <div className="flex w-full items-center justify-between px-4 sm:px-8 lg:px-12 py-3 sm:py-3.5">
                <Link
                  href="/blog"
                  title="Outlinked — Torna alla Home del Blog"
                  className="group flex items-center gap-2.5 text-base font-bold text-foreground sm:text-lg"
                >
                  <span
                    aria-hidden
                    className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#1c79c4] text-[11px] font-black text-white shadow-md shadow-[#1c79c4]/30 transition-transform group-hover:scale-105"
                  >
                    out
                  </span>
                  <span className="tracking-tight font-bold">Outlinked</span>
                </Link>
                <div className="flex items-center gap-2.5 sm:gap-4">
                  {/* Micro-popover per la Newsletter */}
                  <NavNewsletterSlider />

                  <span className="hidden md:inline-block text-xs font-mono text-muted">
                    By Pedro Rojo
                  </span>
                  <ThemeToggle />
                </div>
              </div>
            </header>

            {/* Main content centrato che scorre liberamente tra navbar e footer */}
            <main className="mx-auto w-full max-w-5xl flex-1 px-4 pt-20 pb-20 sm:px-6 sm:pt-24 sm:pb-24">
              {children}
            </main>

            {/* Footer a tutta larghezza incollato in fondo con satinatura leggera cristallina (8px) */}
            <footer className="fixed bottom-0 left-0 right-0 z-40 w-full border-t border-border/40 bg-background/30 dark:bg-background/40 backdrop-blur-[8px] transition-colors duration-200">
              <div className="flex w-full flex-col sm:flex-row items-center justify-between gap-1.5 sm:gap-3 px-4 sm:px-8 lg:px-12 py-2.5 sm:py-3 text-xs text-muted">
                <span>Outlinked · Curato da Pedro Rojo</span>
                <span className="text-[11px] text-muted-foreground hidden sm:inline">
                  In qualità di Affiliato Amazon, Outlinked riceve un guadagno dagli acquisti idonei.
                </span>
              </div>
            </footer>
          </div>
          <Analytics />
          <SpeedInsights />
        </ThemeProvider>
      </body>
    </html>
  );
}

function NavItem({ href, label, badge, title }: { href: string; label: string; badge: number; title?: string }) {
  return (
    <Link href={href} title={title ?? label} className="relative flex items-center gap-1.5 hover:text-foreground">
      {label}
      {badge > 0 && (
        <span className="inline-flex min-w-[18px] items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-semibold leading-[18px] text-white">
          {badge > 99 ? "99+" : badge}
        </span>
      )}
    </Link>
  );
}
