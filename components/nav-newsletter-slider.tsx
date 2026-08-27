"use client";

import { useState, useRef, useEffect } from "react";

export function NavNewsletterSlider() {
  const [isOpen, setIsOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [alreadySubscribed, setAlreadySubscribed] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const popoverRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    try {
      if (localStorage.getItem("outlinked_subscribed") === "true") {
        setAlreadySubscribed(true);
      }
    } catch {
      // noop
    }
  }, []);

  // Gestione click esterno ed Escape per chiudere il popover
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        popoverRef.current &&
        !popoverRef.current.contains(e.target as Node) &&
        buttonRef.current &&
        !buttonRef.current.contains(e.target as Node)
      ) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen) {
        setIsOpen(false);
        buttonRef.current?.focus();
      }
    };

    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
      window.addEventListener("keydown", handleKeyDown);
      setTimeout(() => inputRef.current?.focus(), 60);
    }

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmed = email.trim();
    if (!trimmed) {
      setError("Inserisci il tuo indirizzo email");
      inputRef.current?.focus();
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setError("Inserisci un'email valida (es. nome@dominio.it)");
      inputRef.current?.focus();
      return;
    }

    if (loading) return;

    setLoading(true);

    try {
      const res = await fetch("/api/newsletter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: trimmed }),
      });

      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Errore durante l'iscrizione");
      }

      setSuccess(true);
      setEmail("");
      try {
        localStorage.setItem("outlinked_subscribed", "true");
        setAlreadySubscribed(true);
      } catch {
        // noop
      }

      setTimeout(() => {
        setSuccess(false);
        setIsOpen(false);
      }, 4000);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Errore durante l'invio");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative">
      {/* Bottone Fisso nella Navbar */}
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-label="Iscriviti alla newsletter quotidiana"
        className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold shadow-sm transition-all ${
          alreadySubscribed
            ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/20"
            : isOpen
            ? "border-accent bg-accent/15 text-accent ring-2 ring-accent/20"
            : "border-border/80 bg-card dark:bg-[#0c1220] text-foreground/90 hover:border-border hover:bg-card-subtle"
        }`}
      >
        {alreadySubscribed ? (
          <>
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            <span>Iscritto</span>
          </>
        ) : (
          <>
            <svg className="h-3.5 w-3.5 text-accent" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
            </svg>
            <span>Iscriviti</span>
          </>
        )}
      </button>

      {/* Popover Satinato Fluttuante a Discesa con Caret Point */}
      {isOpen && (
        <div
          ref={popoverRef}
          className="absolute right-0 top-full mt-3 z-50 w-[300px] sm:w-[330px] rounded-2xl border border-border/80 bg-card/95 dark:bg-[#0c1220]/95 p-4 sm:p-5 shadow-2xl backdrop-blur-xl animate-in fade-in zoom-in-95 duration-150"
        >
          {/* Freccia / Caret puntata verso il bottone */}
          <div
            aria-hidden="true"
            className="absolute -top-1.5 right-6 h-3 w-3 rotate-45 border-l border-t border-border/80 bg-card dark:bg-[#0c1220]"
          />

          {success ? (
            <div className="space-y-2 text-center py-2 relative z-10">
              <div className="mx-auto flex h-9 w-9 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-500 text-base font-bold shadow-sm">
                ✓
              </div>
              <h4 className="text-sm font-bold text-foreground">Email inviata con successo!</h4>
              <p className="text-xs leading-relaxed text-muted-foreground">
                Controlla la tua casella di posta e clicca sul link di conferma per attivare le tue pillole quotidiane.
              </p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} noValidate className="space-y-3.5 relative z-10">
              {/* Header Box */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[#1c79c4]/15 text-xs text-[#38bdf8]">
                    ✉️
                  </span>
                  <span className="text-xs font-bold text-foreground">Edizione Quotidiana</span>
                </div>
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="rounded-md p-1 text-muted hover:text-foreground hover:bg-card-subtle transition"
                  title="Chiudi"
                >
                  <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              {/* Descrizione accattivante */}
              <p className="text-xs leading-relaxed text-muted-foreground">
                La cultura tech e finanza spiegata in <strong>1 meme + sintesi critica in 30s</strong> ogni mattina.
              </p>

              {/* Campo Input + Pulsante CTA */}
              <div className="flex flex-col gap-2 pt-0.5">
                <input
                  ref={inputRef}
                  type="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="La tua migliore email..."
                  className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-xs sm:text-sm text-foreground placeholder:text-muted focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
                />

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full rounded-xl bg-[#1c79c4] hover:bg-[#156cb3] text-white py-2.5 text-xs sm:text-sm font-bold shadow-md shadow-[#1c79c4]/25 transition hover:shadow-lg disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {loading ? (
                    <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent" />
                  ) : (
                    <span>Ricevi gratis ogni mattina</span>
                  )}
                </button>
              </div>

              {/* Messaggio di Errore personalizzato (addio tooltip browser) */}
              {error && (
                <p className="text-center text-[11px] font-medium text-red-400 animate-in fade-in duration-100">
                  {error}
                </p>
              )}

              {/* Micro Rassicurazione */}
              <p className="text-center text-[10px] text-muted pt-0.5">
                Zero spam · Nessun costo · Cancellati quando vuoi con 1 click
              </p>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
