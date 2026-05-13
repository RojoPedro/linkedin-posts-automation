import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "LinkedIn Posts Automation",
  description: "Newsletter -> draft AI -> LinkedIn pipeline",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="it">
      <body className="min-h-screen">
        <div className="mx-auto flex min-h-screen max-w-6xl flex-col">
          <header className="flex items-center justify-between border-b border-border px-6 py-4">
            <Link href="/" className="text-lg font-semibold">
              LinkedIn Automation
            </Link>
            <nav className="flex gap-5 text-sm text-muted">
              <Link href="/" className="hover:text-foreground">Overview</Link>
              <Link href="/drafts" className="hover:text-foreground">Drafts</Link>
              <Link href="/history" className="hover:text-foreground">History</Link>
              <Link href="/sources" className="hover:text-foreground">Sources</Link>
            </nav>
          </header>
          <main className="flex-1 px-6 py-8">{children}</main>
          <footer className="border-t border-border px-6 py-4 text-xs text-muted">
            zero-cost stack: Next.js · Supabase · Gemini · GH Actions
          </footer>
        </div>
      </body>
    </html>
  );
}
