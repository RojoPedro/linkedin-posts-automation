"use client";

import { useTransition, useEffect, useRef } from "react";
import { useRouter, usePathname, useSearchParams } from "next/navigation";

export function BlogSearch({ placeholder = "Cerca edizioni, meme, argomenti..." }: { placeholder?: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();
  const inputRef = useRef<HTMLInputElement>(null);

  const currentQuery = searchParams.get("q") ?? "";

  const debounceTimerRef = useRef<NodeJS.Timeout | null>(null);

  const handleSearch = (term: string) => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }

    debounceTimerRef.current = setTimeout(() => {
      const params = new URLSearchParams(searchParams.toString());
      if (term.trim()) {
        params.set("q", term);
      } else {
        params.delete("q");
      }

      startTransition(() => {
        const queryString = params.toString();
        router.replace(`${pathname}${queryString ? `?${queryString}` : ""}`, { scroll: false });
      });
    }, 220);
  };

  useEffect(() => {
    return () => {
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    };
  }, []);

  // Scorciatoia Cmd+K / Ctrl+K per mettere a fuoco la barra
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        inputRef.current?.focus();
      }
      if (e.key === "Escape" && document.activeElement === inputRef.current) {
        inputRef.current?.blur();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  return (
    <div className="relative w-full max-w-xl sm:max-w-2xl mx-auto pt-1">
      <div className="relative flex items-center rounded-2xl border border-border/70 bg-card/70 backdrop-blur-md shadow-sm transition-all duration-200 focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/20 hover:border-border/90">
        {/* Search Icon */}
        <div className="pointer-events-none pl-4 pr-2 text-muted">
          <svg
            className={`h-4.5 w-4.5 transition-colors ${isPending ? "animate-spin text-accent" : ""}`}
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
          >
            {isPending ? (
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            ) : (
              <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            )}
          </svg>
        </div>

        {/* Input */}
        <input
          ref={inputRef}
          type="text"
          defaultValue={currentQuery}
          onChange={(e) => handleSearch(e.target.value)}
          placeholder={placeholder}
          className="w-full bg-transparent py-3 pr-20 text-sm sm:text-[15px] text-foreground placeholder:text-muted focus:outline-none"
          aria-label="Cerca tra i post"
        />

        {/* Action icons / Clear / Shortcut badge */}
        <div className="absolute right-2.5 flex items-center gap-1.5">
          {currentQuery ? (
            <button
              type="button"
              onClick={() => {
                if (inputRef.current) inputRef.current.value = "";
                handleSearch("");
              }}
              title="Cancella ricerca"
              className="rounded-lg p-1 text-muted hover:bg-card-subtle hover:text-foreground transition-colors"
            >
              <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          ) : (
            <kbd className="hidden sm:inline-flex items-center gap-0.5 rounded-md border border-border/80 bg-background/60 px-1.5 py-0.5 font-mono text-[10px] text-muted">
              ⌘K
            </kbd>
          )}
        </div>
      </div>
    </div>
  );
}
