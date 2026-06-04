import type { Metadata } from "next";
import Link from "next/link";
import { isAuthenticated } from "@/lib/dashboard-auth";
import { AuthLink } from "@/components/auth-link";
import "./globals.css";

export const metadata: Metadata = {
  title: "Outlinked",
  description: "Newsletter -> AI draft -> LinkedIn pipeline",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const authed = await isAuthenticated();

  return (
    <html lang="it">
      <body className="min-h-screen">
        <div className="mx-auto flex min-h-screen max-w-6xl flex-col">
          <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-border px-4 py-3 sm:px-6 sm:py-4">
            <Link href="/" className="flex items-center gap-2 text-base font-semibold sm:text-lg">
              <span aria-hidden className="flex h-6 w-6 items-center justify-center rounded bg-[#1c79c4] text-[10px] font-black text-white">
                out
              </span>
              Outlinked
            </Link>
            <nav className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-muted sm:gap-x-5 sm:text-sm">
              <Link href="/" className="hover:text-foreground">Overview</Link>
              <Link href="/ideas" className="hover:text-foreground">Idee</Link>
              <Link href="/drafts" className="hover:text-foreground">Draft</Link>
              <Link href="/history" className="hover:text-foreground">History</Link>
              <Link href="/sources" className="hover:text-foreground">Sources</Link>
              <span className="hidden h-4 w-px bg-border sm:inline-block" aria-hidden />
              <AuthLink authed={authed} />
            </nav>
          </header>
          <main className="flex-1 px-4 py-6 sm:px-6 sm:py-8">{children}</main>
          <footer className="border-t border-border px-4 py-4 text-xs text-muted sm:px-6">
            zero-cost stack: Next.js · Supabase · Gemini · GH Actions
          </footer>
        </div>
      </body>
    </html>
  );
}
