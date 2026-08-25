"use client";

import { useState } from "react";
import { topicHex } from "@/lib/topic-colors";

export function NewsletterSignup({ topic = "tech" }: { topic?: string }) {
  const [email, setEmail] = useState("");
  const [hpField, setHpField] = useState(""); // Honeypot anti-bot
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const accent = topicHex(topic);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || loading) return;

    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/newsletter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, hp_field: hpField }),
      });

      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Errore durante l'iscrizione");
      }

      setSuccess(true);
      setEmail("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Si è verificato un errore");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="my-10 rounded-2xl border border-border/80 bg-gradient-to-b from-[#161c28] to-[#0f141f] p-6 text-center shadow-xl sm:p-8">
      <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-accent/10 text-lg mb-3">
        ✉️
      </div>
      <h3 className="text-lg font-semibold text-foreground sm:text-xl">
        Rimani Aggiornato
      </h3>
      <p className="mx-auto mt-1 max-w-md text-xs text-muted-foreground sm:text-sm leading-relaxed">
        Ricevi 1 meme + 1 pillola di analisi critica direttamente nella tua casella di posta. Zero spam, solo fatti e lucidità.
      </p>

      {success ? (
        <div className="mt-5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-xs text-emerald-300 font-medium">
          📩 <strong>Ti abbiamo inviato un'email di conferma!</strong><br />
          Controlla la tua casella di posta e clicca sul link per attivare l'iscrizione.
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mt-5 flex flex-col sm:flex-row gap-2 max-w-md mx-auto relative">
          {/* Honeypot field - invisibile agli utenti, trappola per spam bot */}
          <input
            type="text"
            name="hp_field"
            value={hpField}
            onChange={(e) => setHpField(e.target.value)}
            tabIndex={-1}
            autoComplete="off"
            aria-hidden="true"
            className="absolute left-[-9999px] opacity-0 h-0 w-0"
          />

          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="La tua migliore email..."
            required
            className="flex-1 rounded-lg border border-border bg-black/40 px-3.5 py-2.5 text-xs sm:text-sm text-foreground placeholder:text-muted focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
          />
          <button
            type="submit"
            disabled={loading}
            className="rounded-lg px-5 py-2.5 text-xs sm:text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-50"
            style={{ backgroundColor: accent }}
          >
            {loading ? "Invio..." : "Iscriviti"}
          </button>
        </form>
      )}

      {error && <p className="mt-2 text-xs text-red-400">{error}</p>}
    </div>
  );
}
