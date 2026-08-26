"use client";

import { useTheme, Theme } from "@/components/theme-provider";
import { useEffect, useState } from "react";

export function ThemeToggle() {
  const { theme, resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(false);
    const timer = setTimeout(() => setMounted(true), 10);
    return () => clearTimeout(timer);
  }, []);

  if (!mounted) {
    return (
      <div className="h-8 w-8 rounded-lg border border-border/60 bg-card/40 opacity-0" />
    );
  }

  const cycleTheme = () => {
    if (theme === "system") {
      setTheme("light");
    } else if (theme === "light") {
      setTheme("dark");
    } else {
      setTheme("system");
    }
  };

  const getLabel = () => {
    if (theme === "system") return `Tema: Sistema (${resolvedTheme === "dark" ? "Scuro" : "Chiaro"})`;
    if (theme === "dark") return "Tema: Scuro";
    return "Tema: Chiaro";
  };

  return (
    <button
      type="button"
      onClick={cycleTheme}
      title={getLabel()}
      aria-label={getLabel()}
      className="group relative flex h-8 items-center gap-1.5 rounded-lg border border-border/80 bg-card/60 px-2.5 text-xs font-medium text-muted hover:border-border hover:bg-card hover:text-foreground transition-all active:scale-95 shadow-sm"
    >
      {/* Icona reattiva */}
      {theme === "system" ? (
        <span className="text-xs">💻</span>
      ) : resolvedTheme === "dark" ? (
        <span className="text-xs text-amber-300">🌙</span>
      ) : (
        <span className="text-xs text-amber-500">☀️</span>
      )}

      <span className="text-[11px] font-medium tracking-tight">
        {theme === "system" ? "Auto" : theme === "dark" ? "Scuro" : "Chiaro"}
      </span>
    </button>
  );
}
